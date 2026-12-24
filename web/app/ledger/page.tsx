"use client";

import { useEffect, useState } from "react";
import type { RecordModel } from "pocketbase";
import AppShell from "@/components/AppShell";
import { useCompany } from "@/lib/useCompany";
import { pb } from "@/lib/pb";
import { errorText } from "@/lib/errors";
import { fromMinor } from "@/lib/money";

// Shows every line of every POSTED entry. Drafts and voided entries are not in the ledger.
export default function LedgerPage() {
  const { company, error: companyError, loading } = useCompany();
  const [accounts, setAccounts] = useState<RecordModel[]>([]);
  const [lines, setLines] = useState<RecordModel[]>([]);
  const [accountFilter, setAccountFilter] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    Promise.all([
      pb.collection("accounts").getFullList({ filter: `company = "${company.id}"`, sort: "code" }),
      pb.collection("journal_lines").getFullList({
        filter: `company = "${company.id}" && entry.status = "posted"`,
        expand: "entry,account",
      }),
    ])
      .then(([a, l]) => {
        setAccounts(a);
        // Sort by entry date, then by creation time.
        l.sort((x, y) => {
          const dx = String(x.expand?.entry?.entry_date ?? "");
          const dy = String(y.expand?.entry?.entry_date ?? "");
          return dx === dy ? String(x.created).localeCompare(String(y.created)) : dx.localeCompare(dy);
        });
        setLines(l);
      })
      .catch((e: unknown) => setMessage(errorText(e)));
  }, [company]);

  const shown = accountFilter ? lines.filter((l) => l.account === accountFilter) : lines;
  const totalDebit = shown.reduce((s, l) => s + Number(l.debit_minor ?? 0), 0);
  const totalCredit = shown.reduce((s, l) => s + Number(l.credit_minor ?? 0), 0);

  return (
    <AppShell title="General Ledger">
      {(companyError || (!loading && !company)) && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {companyError}
        </p>
      )}
      {message && <p className="mb-4 text-sm text-red-700">{message}</p>}

      {company && (
        <div className="card overflow-x-auto p-0">
          <div className="flex items-center justify-between border-b border-navy-100 px-4 py-3">
            <label className="text-sm font-medium">
              Account{" "}
              <select
                className="input ml-2 !w-auto !py-1.5"
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
              >
                <option value="">All accounts</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} · {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-navy-100 text-neutral-600">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Entry</th>
                <th className="px-4 py-3 font-medium">Account</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 text-right font-medium">Debit</th>
                <th className="px-4 py-3 text-right font-medium">Credit</th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-neutral-600">
                    No posted entries yet. Post a balanced journal entry to see it here.
                  </td>
                </tr>
              )}
              {shown.map((l) => (
                <tr key={l.id} className="border-b border-neutral-200 last:border-0">
                  <td className="px-4 py-3">{String(l.expand?.entry?.entry_date ?? "").slice(0, 10)}</td>
                  <td className="px-4 py-3 font-mono">{l.expand?.entry?.number}</td>
                  <td className="px-4 py-3">
                    {l.expand?.account?.code} · {l.expand?.account?.name}
                  </td>
                  <td className="px-4 py-3">{l.description || l.expand?.entry?.memo}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{Number(l.debit_minor) ? fromMinor(l.debit_minor) : ""}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{Number(l.credit_minor) ? fromMinor(l.credit_minor) : ""}</td>
                </tr>
              ))}
            </tbody>
            {shown.length > 0 && (
              <tfoot className="font-semibold">
                <tr>
                  <td className="px-4 py-3" colSpan={4}>
                    Totals
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{fromMinor(totalDebit)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{fromMinor(totalCredit)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </AppShell>
  );
}
