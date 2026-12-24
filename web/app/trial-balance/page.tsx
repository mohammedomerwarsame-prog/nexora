"use client";

import { useEffect, useState } from "react";
import type { RecordModel } from "pocketbase";
import AppShell from "@/components/AppShell";
import { useCompany } from "@/lib/useCompany";
import { pb } from "@/lib/pb";
import { errorText } from "@/lib/errors";
import { fromMinor } from "@/lib/money";

type Row = { id: string; code: string; name: string; debit: number; credit: number };

export default function TrialBalancePage() {
  const { company, error: companyError, loading } = useCompany();
  const [rows, setRows] = useState<Row[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    Promise.all([
      pb.collection("accounts").getFullList({ filter: `company = "${company.id}"`, sort: "code" }),
      pb.collection("journal_lines").getFullList({
        filter: `company = "${company.id}" && entry.status = "posted"`,
        fields: "account,debit_minor,credit_minor",
      }),
    ])
      .then(([accounts, lines]: [RecordModel[], RecordModel[]]) => {
        const totals = new Map<string, { debit: number; credit: number }>();
        for (const l of lines) {
          const t = totals.get(l.account) ?? { debit: 0, credit: 0 };
          t.debit += Number(l.debit_minor ?? 0);
          t.credit += Number(l.credit_minor ?? 0);
          totals.set(l.account, t);
        }
        // Show each account's net balance on its natural side: debit or credit, never both.
        setRows(
          accounts
            .map((a) => {
              const t = totals.get(a.id) ?? { debit: 0, credit: 0 };
              const net = t.debit - t.credit;
              return {
                id: a.id,
                code: a.code,
                name: a.name,
                debit: net > 0 ? net : 0,
                credit: net < 0 ? -net : 0,
              };
            })
            .filter((r) => r.debit !== 0 || r.credit !== 0),
        );
      })
      .catch((e: unknown) => setMessage(errorText(e)));
  }, [company]);

  const totalDebit = rows.reduce((s, r) => s + r.debit, 0);
  const totalCredit = rows.reduce((s, r) => s + r.credit, 0);
  const inBalance = totalDebit === totalCredit;

  return (
    <AppShell title="Trial Balance">
      {(companyError || (!loading && !company)) && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {companyError}
        </p>
      )}
      {message && <p className="mb-4 text-sm text-red-700">{message}</p>}

      {company && (
        <div className="card overflow-x-auto p-0">
          <div className="flex items-center justify-between border-b border-navy-100 px-4 py-3 text-sm">
            <span className="text-neutral-600">Posted entries only</span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${inBalance ? "bg-teal-50 text-teal-700" : "bg-red-50 text-red-700"}`}
            >
              {inBalance ? "Debits equal credits" : "Out of balance"}
            </span>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-navy-100 text-neutral-600">
              <tr>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Account</th>
                <th className="px-4 py-3 text-right font-medium">Debit</th>
                <th className="px-4 py-3 text-right font-medium">Credit</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-neutral-600">
                    No posted balances yet.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-neutral-200 last:border-0">
                  <td className="px-4 py-3 font-mono">{r.code}</td>
                  <td className="px-4 py-3">{r.name}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.debit ? fromMinor(r.debit) : ""}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.credit ? fromMinor(r.credit) : ""}</td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot className="font-semibold">
                <tr>
                  <td className="px-4 py-3" colSpan={2}>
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
