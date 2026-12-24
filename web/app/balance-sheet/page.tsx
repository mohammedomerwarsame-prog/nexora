"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { useCompany } from "@/lib/useCompany";
import { errorText } from "@/lib/errors";
import { postedBalances } from "@/lib/statements";
import { fromMinor, today } from "@/lib/money";

type Line = { id: string; code: string; name: string; amount: number };

export default function BalanceSheetPage() {
  const { company, error: companyError, loading } = useCompany();
  const [asOf, setAsOf] = useState(today());
  const [assets, setAssets] = useState<Line[]>([]);
  const [liabilities, setLiabilities] = useState<Line[]>([]);
  const [equity, setEquity] = useState<Line[]>([]);
  const [earnings, setEarnings] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    setMessage(null);
    // Balances up to the chosen date. Profit or loss not yet closed to equity is shown as "Current earnings".
    postedBalances(company.id, { to: asOf })
      .then(({ accounts, net }) => {
        const lines = (type: string, sign: 1 | -1): Line[] =>
          accounts
            .filter((a) => a.type === type)
            .map((a) => ({ id: a.id, code: a.code, name: a.name, amount: sign * (net.get(a.id) ?? 0) }))
            .filter((l) => l.amount !== 0);
        setAssets(lines("asset", 1));
        setLiabilities(lines("liability", -1));
        setEquity(lines("equity", -1));
        const rev = lines("revenue", -1).reduce((s, l) => s + l.amount, 0);
        const exp = lines("expense", 1).reduce((s, l) => s + l.amount, 0);
        setEarnings(rev - exp);
      })
      .catch((e: unknown) => setMessage(errorText(e)));
  }, [company, asOf]);

  const totalAssets = assets.reduce((s, l) => s + l.amount, 0);
  const totalLiabilities = liabilities.reduce((s, l) => s + l.amount, 0);
  const totalEquity = equity.reduce((s, l) => s + l.amount, 0) + earnings;
  const balanced = totalAssets === totalLiabilities + totalEquity;

  return (
    <AppShell title="Balance Sheet">
      {(companyError || (!loading && !company)) && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {companyError}
        </p>
      )}
      {message && <p className="mb-4 text-sm text-red-700">{message}</p>}

      {company && (
        <>
          <div className="card mb-6 flex flex-wrap items-center gap-4">
            <label className="text-sm font-medium">
              As of
              <input className="input mt-1.5 !w-auto" type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} />
            </label>
            <span
              className={`ml-auto rounded-full px-3 py-1 text-xs font-semibold ${balanced ? "bg-teal-50 text-teal-700" : "bg-red-50 text-red-700"}`}
            >
              {balanced ? "Assets = Liabilities + Equity" : "Out of balance"}
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Block title="Assets" lines={assets} total={totalAssets} />
            <div className="space-y-6">
              <Block title="Liabilities" lines={liabilities} total={totalLiabilities} />
              <Block
                title="Equity"
                lines={[
                  ...equity,
                  ...(earnings !== 0 ? [{ id: "earnings", code: "", name: "Current earnings", amount: earnings }] : []),
                ]}
                total={totalEquity}
              />
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}

function Block({ title, lines, total }: { title: string; lines: Line[]; total: number }) {
  return (
    <div className="card overflow-hidden p-0">
      <h2 className="bg-white px-5 py-3 text-sm font-semibold uppercase tracking-wide text-neutral-600">{title}</h2>
      <table className="w-full text-sm">
        <tbody>
          {lines.length === 0 && (
            <tr>
              <td className="px-5 py-3 text-neutral-600">No posted balances.</td>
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
                Total {title.toLowerCase()}
              </td>
              <td className="px-5 py-2.5 text-right tabular-nums">{fromMinor(total)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
