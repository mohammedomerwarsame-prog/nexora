"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { useCompany } from "@/lib/useCompany";
import { errorText } from "@/lib/errors";
import { postedBalances, yearStart } from "@/lib/statements";
import { fromMinor, today } from "@/lib/money";

type Line = { id: string; code: string; name: string; amount: number };

export default function IncomeStatementPage() {
  const { company, error: companyError, loading } = useCompany();
  const [from, setFrom] = useState(yearStart());
  const [to, setTo] = useState(today());
  const [revenue, setRevenue] = useState<Line[]>([]);
  const [expenses, setExpenses] = useState<Line[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    setMessage(null);
    postedBalances(company.id, { from, to })
      .then(({ accounts, net }) => {
        const lines = (type: string, sign: 1 | -1): Line[] =>
          accounts
            .filter((a) => a.type === type)
            .map((a) => ({ id: a.id, code: a.code, name: a.name, amount: sign * (net.get(a.id) ?? 0) }))
            .filter((l) => l.amount !== 0);
        // Revenue increases on the credit side, expenses on the debit side.
        setRevenue(lines("revenue", -1));
        setExpenses(lines("expense", 1));
      })
      .catch((e: unknown) => setMessage(errorText(e)));
  }, [company, from, to]);

  const totalRevenue = revenue.reduce((s, l) => s + l.amount, 0);
  const totalExpenses = expenses.reduce((s, l) => s + l.amount, 0);
  const netIncome = totalRevenue - totalExpenses;

  return (
    <AppShell title="Income Statement">
      {(companyError || (!loading && !company)) && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {companyError}
        </p>
      )}
      {message && <p className="mb-4 text-sm text-red-700">{message}</p>}

      {company && (
        <>
          <div className="card mb-6 flex flex-wrap gap-4">
            <label className="text-sm font-medium">
              From
              <input className="input mt-1.5 !w-auto" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              To
              <input className="input mt-1.5 !w-auto" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </div>

          <div className="card max-w-3xl p-0 overflow-hidden">
            <Section title="Revenue" lines={revenue} total={totalRevenue} totalLabel="Total revenue" />
            <Section title="Expenses" lines={expenses} total={totalExpenses} totalLabel="Total expenses" />
            <div className="flex justify-between bg-navy-50 px-5 py-4 text-base font-semibold">
              <span>Net income</span>
              <span className={`tabular-nums ${netIncome < 0 ? "text-red-700" : "text-teal-700"}`}>
                {fromMinor(netIncome)}
              </span>
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}

function Section({ title, lines, total, totalLabel }: { title: string; lines: Line[]; total: number; totalLabel: string }) {
  return (
    <div className="border-b border-navy-100">
      <h2 className="bg-white px-5 py-3 text-sm font-semibold uppercase tracking-wide text-neutral-600">{title}</h2>
      <table className="w-full text-sm">
        <tbody>
          {lines.length === 0 && (
            <tr>
              <td className="px-5 py-3 text-neutral-600">No posted amounts in this period.</td>
            </tr>
          )}
          {lines.map((l) => (
            <tr key={l.id} className="border-t border-neutral-200">
              <td className="px-5 py-2.5 font-mono text-neutral-600">{l.code}</td>
              <td className="px-5 py-2.5">{l.name}</td>
              <td className="px-5 py-2.5 text-right tabular-nums">{fromMinor(l.amount)}</td>
            </tr>
          ))}
          {lines.length > 0 && (
            <tr className="border-t border-navy-100 font-semibold">
              <td className="px-5 py-2.5" colSpan={2}>
                {totalLabel}
              </td>
              <td className="px-5 py-2.5 text-right tabular-nums">{fromMinor(total)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
