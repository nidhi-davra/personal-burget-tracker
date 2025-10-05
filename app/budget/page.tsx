"use client";

import BudgetView from "./BudgetView";

export default function BudgetPage() {
  return (
    <div className="min-h-screen p-6 max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Budget Tracker</h1>
        <div className="flex items-center gap-2">
          <a
            href="/"
            className="text-sm rounded-md border border-black/[.08] dark:border-white/[.145] px-3 py-1.5 hover:bg-[#f2f2f2] dark:hover:bg-[#1a1a1a]"
          >
            Home
          </a>
        </div>
      </div>
      <BudgetView />
    </div>
  );
}


