"use client";

import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import BudgetView from "./budget/BudgetView";

export default function Home() {
  const handleLogout = async () => {
    try {
      await signOut(auth);
      window.location.href = "/login";
    } catch {}
  };

  return (
    <div className="min-h-screen p-8 sm:p-16">
      <header className="flex items-center justify-between max-w-5xl mx-auto mb-8">
        <a href="/" className="text-xl font-bold">Budget Tracker</a>
        <button onClick={handleLogout} className="h-10 rounded-md border border-black/[.08] dark:border-white/[.145] px-4">Logout</button>
      </header>
      <main className="max-w-5xl mx-auto">
        <BudgetView />
      </main>
    </div>
  );
}
