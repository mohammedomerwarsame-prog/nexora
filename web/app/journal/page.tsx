"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import type { RecordModel } from "pocketbase";
import AppShell from "@/components/AppShell";
import { useCompany } from "@/lib/useCompany";
import { pb } from "@/lib/pb";
import { errorText } from "@/lib/errors";
import { today } from "@/lib/money";

export default function JournalPage() {
  const router = useRouter();
  const { company, error: companyError, loading } = useCompany();
  const [entries, setEntries] = useState<RecordModel[]>([]);
  const [number, setNumber] = useState("");
  const [entryDate, setEntryDate] = useState(today());
  const [memo, setMemo] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(companyId: string) {
    const items = await pb.collection("journal_entries").getFullList({
      filter: `company = "${companyId}"`,
      sort: "-entry_date,-created",
    });
    setEntries(items);
  }

  useEffect(() => {
    if (company) load(company.id).catch((e: unknown) => setMessage(errorText(e)));
  }, [company]);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!company) return;
    setBusy(true);
    setMessage(null);
    try {
      // Entries start as drafts. Lines are added on the next page, then the entry is posted.
      const rec = await pb.collection("journal_entries").create({
        company: company.id,
        number: number.trim(),
        entry_date: entryDate,
        memo: memo.trim(),
        status: "draft",
      });
      router.push(`/journal/${rec.id}`);
    } catch (err) {
      setMessage(errorText(err));
      setBusy(false);
    }
  }

  return (
    <AppShell title="Journal Entries">
      {(companyError || (!loading && !company)) && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {companyError}
        </p>
      )}
      {loading && <p className="text-sm text-neutral-600">Loading…</p>}

      {company && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={create} className="card h-fit space-y-4">
            <h2 className="font-semibold text-navy">New journal entry</h2>
            <label className="block text-sm font-medium">
              Number
              <input className="input mt-1.5" required value={number} onChange={(e) => setNumber(e.target.value)} />
            </label>
            <label className="block text-sm font-medium">
              Date
              <input
                className="input mt-1.5"
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </label>
            <label className="block text-sm font-medium">
              Memo
              <input className="input mt-1.5" value={memo} onChange={(e) => setMemo(e.target.value)} />
            </label>
            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy ? "Creating…" : "Create draft"}
            </button>
            {message && <p className="text-sm text-red-700">{message}</p>}
          </form>

          <div className="card lg:col-span-2 overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-navy-100 text-neutral-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Number</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Memo</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {entries.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-neutral-600">
                      No journal entries yet.
                    </td>
                  </tr>
                )}
                {entries.map((en) => (
                  <tr key={en.id} className="border-b border-neutral-200 last:border-0">
                    <td className="px-4 py-3">
                      <Link href={`/journal/${en.id}`} className="font-mono text-teal-700 hover:underline">
                        {en.number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{String(en.entry_date).slice(0, 10)}</td>
                    <td className="px-4 py-3">{en.memo}</td>
                    <td className="px-4 py-3 capitalize">{en.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
