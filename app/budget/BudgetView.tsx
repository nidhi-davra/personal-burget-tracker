"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";

type Category = {
  id: string;
  name: string;
};

type Tx = {
  id: string;
  type: "income" | "expense";
  amount: number;
  categoryId?: string | null;
  dateISO: string; // YYYY-MM-DD
  note?: string;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function getTodayISO() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function getMonthKey(dateISO: string) {
  return dateISO.slice(0, 7); // YYYY-MM
}

function formatMonthShort(ym: string) {
  const [y, m] = ym.split("-");
  const date = new Date(Number(y), Number(m) - 1, 1);
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(date);
}

export default function BudgetView() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [isClient, setIsClient] = useState(false);
  const txDateRef = useRef<HTMLInputElement>(null);
  const viewMonthRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Tx[]>([]);

  const [newCat, setNewCat] = useState("");

  const [txType, setTxType] = useState<"income" | "expense">("expense");
  const [txAmount, setTxAmount] = useState<string>("");
  const [txCategoryId, setTxCategoryId] = useState<string | "">("");
  const [txDateISO, setTxDateISO] = useState<string>(getTodayISO());
  const [viewMonth, setViewMonth] = useState<string>(getTodayISO().slice(0, 7));
  const [txNote, setTxNote] = useState<string>("");

  const monthKey = useMemo(() => getMonthKey(viewMonth + "-01"), [viewMonth]);

  useEffect(() => {
    setIsClient(true);
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) {
        router.replace("/login");
        return;
      }
      setUserId(u.uid);
    });
    return () => unsub();
  }, [router]);

  // Load categories for user
  useEffect(() => {
    if (!userId) return;
    const q = query(collection(db, "categories"), where("userId", "==", userId));
    const unsub = onSnapshot(q, (snap) => {
      const list: Category[] = snap.docs.map((d) => ({ id: d.id, name: d.get("name") ?? "" }));
      setCategories(list);
    });
    return () => unsub();
  }, [userId]);

  // Load transactions for selected month (by userMonth key to avoid composite indexes)
  useEffect(() => {
    if (!userId) return;
    const userMonth = `${userId}_${monthKey}`;
    const q = query(collection(db, "transactions"), where("userMonth", "==", userMonth));
    const unsub = onSnapshot(q, (snap) => {
      const list: Tx[] = snap.docs.map((d) => ({
        id: d.id,
        type: d.get("type") ?? "expense",
        amount: Number(d.get("amount") ?? 0),
        categoryId: d.get("categoryId") ?? null,
        dateISO: d.get("dateISO") ?? getTodayISO(),
        note: d.get("note") ?? "",
      }));
      // Sort newest first by dateISO
      list.sort((a, b) => (a.dateISO < b.dateISO ? 1 : a.dateISO > b.dateISO ? -1 : 0));
      setTransactions(list);
    });
    return () => unsub();
  }, [userId, monthKey]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    const name = newCat.trim();
    if (!name) return;
    await addDoc(collection(db, "categories"), { userId, name, createdAt: serverTimestamp() });
    setNewCat("");
  };

  const handleAddTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    const amount = Number(txAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const userMonth = `${userId}_${getMonthKey(txDateISO)}`;
    await addDoc(collection(db, "transactions"), {
      userId,
      userMonth,
      type: txType,
      amount,
      categoryId: txCategoryId || null,
      dateISO: txDateISO,
      note: txNote || "",
      createdAt: serverTimestamp(),
    });
    setTxAmount("");
    setTxNote("");
  };

  const handleDeleteTx = async (id: string) => {
    await deleteDoc(doc(db, "transactions", id));
  };

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      if (t.type === "income") income += t.amount;
      else expense += t.amount;
    }
    return { income, expense, net: income - expense };
  }, [transactions]);

  if (!isClient) {
    return <></>;
  }

  return (
    <div className="space-y-8">
      <section className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-black/[.08] dark:border-white/[.145] p-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-medium">Totals</h2>
            <div className="relative shrink-0 w-44">
              <input
                ref={viewMonthRef}
                type="month"
                value={viewMonth}
                onChange={(e) => setViewMonth(e.target.value)}
                aria-label="Select month"
                className="h-9 w-full pr-10 pl-2 rounded-md border border-black/[.08] dark:border-white/[.145] bg-transparent text-transparent caret-transparent"
              />
              <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-sm text-black/80 dark:text-white/80">
                {formatMonthShort(viewMonth)}
              </span>
              <button
                type="button"
                aria-label="Open month picker"
                onClick={(e) => {
                  e.preventDefault();
                  const el = viewMonthRef.current;
                  if (!el) return;
                  if (typeof (el as any).showPicker === "function") {
                    (el as any).showPicker();
                  } else {
                    el.focus();
                    el.click();
                  }
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
              >
                <svg
                  aria-hidden="true"
                  className="h-5 w-5 text-black/60 dark:text-white/60"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M7 2v3M17 2v3M3 9h18M5 6h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
          </div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span>Income</span><span>{formatCurrency(totals.income)}</span></div>
            <div className="flex justify-between"><span>Expenses</span><span>{formatCurrency(totals.expense)}</span></div>
            <div className="flex justify-between font-medium"><span>Net</span><span>{formatCurrency(totals.net)}</span></div>
          </div>
        </div>
        <form onSubmit={handleAddTx} className="rounded-2xl border border-black/[.08] dark:border-white/[.145] p-6 space-y-2 sm:col-span-2">
          <h2 className="font-medium mb-2">Add transaction</h2>
          <div className="grid sm:grid-cols-6 gap-2 items-center">
            <select value={txType} onChange={(e) => setTxType(e.target.value as any)} className="h-10 px-2 rounded-md border border-black/[.08] dark:border-white/[.145] bg-transparent w-full">
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <input
              type="number"
              min="0"
              step="0.01"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder="Amount"
              className="h-10 px-3 rounded-md border border-black/[.08] dark:border-white/[.145] bg-transparent w-full"
            />
            <select
              value={txCategoryId}
              onChange={(e) => setTxCategoryId(e.target.value)}
              className="h-10 px-2 rounded-md border border-black/[.08] dark:border-white/[.145] bg-transparent w-full sm:col-span-2"
            >
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div className="relative w-full sm:col-span-2">
              <input
                type="date"
                value={txDateISO}
                onChange={(e) => setTxDateISO(e.target.value)}
                ref={txDateRef}
                className="h-10 w-full pr-10 px-2 rounded-md border border-black/[.08] dark:border-white/[.145] bg-transparent"
              />
              <button
                type="button"
                aria-label="Open date picker"
                onClick={(e) => {
                  e.preventDefault();
                  const el = txDateRef.current;
                  if (!el) return;
                  if (typeof (el as any).showPicker === "function") {
                    (el as any).showPicker();
                  } else {
                    el.focus();
                    el.click();
                  }
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
              >
                <svg
                  aria-hidden="true"
                  className="h-5 w-5 text-black/60 dark:text-white/60"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M7 2v3M17 2v3M3 9h18M5 6h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
            <input
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder="Note (optional)"
              className="h-10 px-3 rounded-md border border-black/[.08] dark:border-white/[.145] bg-transparent w-full sm:col-span-6"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="h-10 rounded-md bg-foreground text-background px-4">Add</button>
          </div>
        </form>
      </section>

      <section className="grid sm:grid-cols-3 gap-4">
        <form onSubmit={handleAddCategory} className="rounded-2xl border border-black/[.08] dark:border-white/[.145] p-6 space-y-2">
          <h2 className="font-medium mb-2">Categories</h2>
          <div className="flex gap-2">
            <input
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              placeholder="New category"
              className="flex-1 h-10 px-3 rounded-md border border-black/[.08] dark:border-white/[.145] bg-transparent"
            />
            <button type="submit" className="h-10 rounded-md bg-foreground text-background px-4">Add</button>
          </div>
          <ul className="mt-2 space-y-1 text-sm text-black/80 dark:text-white/80">
            {categories.length === 0 ? <li>No categories yet.</li> : categories.map((c) => (<li key={c.id}>• {c.name}</li>))}
          </ul>
        </form>
        <div className="rounded-2xl border border-black/[.08] dark:border-white/[.145] p-6 sm:col-span-2">
          <h2 className="font-medium mb-2">Transactions ({formatMonthShort(viewMonth)})</h2>
          {transactions.length === 0 ? (
            <p className="text-sm text-black/60 dark:text-white/60">No transactions this month.</p>
          ) : (
            <ul className="divide-y divide-black/[.06] dark:divide-white/[.08]">
              {transactions.map((t) => (
                <li key={t.id} className="py-2 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${t.type === "income" ? "text-green-600 border-green-600/30" : "text-red-600 border-red-600/30"}`}>
                      {t.type}
                    </span>
                    <span className="font-medium">{formatCurrency(t.amount)}</span>
                    <span className="text-sm text-black/60 dark:text-white/60">{t.dateISO}</span>
                    {t.note && <span className="text-sm text-black/70 dark:text-white/70">– {t.note}</span>}
                  </div>
                  <button onClick={() => handleDeleteTx(t.id)} className="text-sm text-red-600">Delete</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}


