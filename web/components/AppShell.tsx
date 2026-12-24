"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useState } from "react";
import { pb } from "@/lib/pb";

// Modules without an href are shown, but not clickable, until they are built.
const NAV: { label: string; href?: string }[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Chart of Accounts", href: "/accounts" },
  { label: "Journal Entries", href: "/journal" },
  { label: "General Ledger", href: "/ledger" },
  { label: "Trial Balance", href: "/trial-balance" },
  { label: "Income Statement", href: "/income-statement" },
  { label: "Balance Sheet", href: "/balance-sheet" },
  { label: "Accounts Receivable" },
  { label: "Accounts Payable" },
  { label: "Cash Management" },
  { label: "Sales" },
  { label: "Purchases" },
  { label: "Inventory" },
  { label: "Payroll" },
  { label: "Human Resources" },
  { label: "Reports" },
  { label: "Settings" },
];

export default function AppShell({ title, children }: { title: string; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const email = pb.authStore.model?.email as string | undefined;

  function signOut() {
    pb.authStore.clear();
    router.replace("/");
  }

  return (
    <div className="flex min-h-screen">
      <aside
        className={`${collapsed ? "w-16" : "w-64"} flex shrink-0 flex-col bg-navy text-white transition-all`}
      >
        <div className="flex h-16 items-center justify-between px-4">
          {!collapsed && <span className="text-lg font-bold tracking-wide">NEXORA</span>}
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-md p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
          >
            {collapsed ? "»" : "«"}
          </button>
        </div>
        <nav className="flex-1 space-y-1 px-2 pb-4">
          {NAV.map((item) => {
            const active = item.href !== undefined && pathname === item.href;
            const base = "flex items-center justify-between rounded-lg px-3 py-2 text-sm";
            if (!item.href) {
              return (
                <div key={item.label} className={`${base} text-white/40`} title="Coming in a later phase">
                  {!collapsed && <span>{item.label}</span>}
                  {!collapsed && <span className="text-[10px] uppercase">Soon</span>}
                </div>
              );
            }
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`${base} ${active ? "bg-teal text-white" : "text-white/85 hover:bg-white/10"}`}
              >
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-navy-100 bg-white px-6">
          <h1 className="text-lg font-semibold text-navy">{title}</h1>
          <div className="flex items-center gap-4">
            {email && <span className="hidden text-sm text-neutral-600 sm:inline">{email}</span>}
            <button onClick={signOut} className="btn-ghost !py-1.5">
              Sign out
            </button>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
