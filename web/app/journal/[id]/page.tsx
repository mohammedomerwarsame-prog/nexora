"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import type { RecordModel } from "pocketbase";
import AppShell from "@/components/AppShell";
import { useCompany } from "@/lib/useCompany";
import { pb } from "@/lib/pb";
import { errorText } from "@/lib/errors";
import { fromMinor, toMinor } from "@/lib/money";

export default function JournalEntryPage() {
  const { id } = useParams<{ id: string }>();
  const { company, error: companyError } = useCompany();
  const [entry, setEntry] = useState<RecordModel | null>(null);
  const [lines, setLines] = useState<RecordModel[]>([]);
  const [accounts, setAccounts] = useState<RecordModel[]>([]);
  const [accountId, setAccountId] = useState("");
  const [debit, setDebit] = useState("");
  const [credit, setCredit] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const [e, l] = await Promise.all([
      pb.collection("journal_entries").getOne(id),
      pb.collection("journal_lines").getFullList({ filter: `entry = "${id}"`, sort: "created", expand: "account" }),
    ]);
    setEntry(e);
    setLines(l);
  }

  useEffect(() => {
    if (!company) return;
    load().catch((err: unknown) => setMessage(errorText(err)));
    pb.collection("accounts")
      .getFullList({ filter: `company = "${company.id}" && is_active = true`, sort: "code" })
      .then(setAccounts)
      .catch((err: unknown) => setMessage(errorText(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company, id]);

  const isDraft = entry?.status === "draft";
  const totalDebit = lines.reduce((s, l) => s + Number(l.debit_minor ?? 0), 0);
  const totalCredit = lines.reduce((s, l) => s + Number(l.credit_minor ?? 0), 0);
  const balanced = lines.length >= 2 && totalDebit > 0 && totalDebit === totalCredit;

  async function addLine(e: FormEvent) {
    e.preventDefault();
    if (!company || !isDraft) return;
    const d = toMinor(debit || "0");
    const c = toMinor(credit || "0");
    if (d === null || c === null) return setMessage("Enter valid amounts.");
    if ((d > 0) === (c > 0)) return setMessage("Enter an amount in either debit or credit, not both or neither.");
    setBusy(true);
    setMessage(null);
    try {
      await pb.collection("journal_lines").create({
        company: company.id,
        entry: id,
        account: accountId,
        debit_minor: d,
        credit_minor: c,
        currency: company.base_currency,
        description: description.trim(),
      });
      setDebit("");
      setCredit("");
      setDescription("");
      await load();
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeLine(lineId: string) {
    setMessage(null);
    try {
      await pb.collection("journal_lines").delete(lineId);
      await load();
    } catch (err) {
      setMessage(errorText(err));
    }
  }

  async function post() {
    setBusy(true);
    setMessage(null);
    try {
      await pb.collection("journal_entries").update(id, { status: "posted" });
      await load();
      setMessage("Entry posted. It is now final.");
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    if (!window.confirm("Discard this draft? It will be marked void and cannot be posted.")) return;
    setBusy(true);
    setMessage(null);
    try {
      await pb.collection("journal_entries").update(id, { status: "void" });
      await load();
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell title={entry ? `Entry ${entry.number}` : "Journal entry"}>
      <Link href="/journal" className="mb-4 inline-block text-sm text-teal-700 hover:underline">
        ← All journal entries
      </Link>

      {companyError && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {companyError}
        </p>
      )}

      {entry && (
        <>
          <div className="card mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-neutral-600">
                {String(entry.entry_date).slice(0, 10)} · <span className="capitalize">{entry.status}</span>
              </p>
              {entry.memo && <p className="mt-1 text-navy">{entry.memo}</p>}
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${balanced ? "bg-teal-50 text-teal-700" : "bg-amber-50 text-amber-700"}`}
              >
                {balanced ? "Balanced" : "Not balanced"}
              </span>
              {isDraft && (
                <>
                  <button onClick={discard} disabled={busy} className="btn-ghost">
                    Discard draft
                  </button>
                  <button onClick={post} disabled={busy || !balanced} className="btn-accent">
                    Post entry
                  </button>
                </>
              )}
            </div>
          </div>

          {message && <p className="mb-4 text-sm text-neutral-600">{message}</p>}

          <div className="grid gap-6 lg:grid-cols-3">
            {isDraft && (
              <form onSubmit={addLine} className="card h-fit space-y-4">
                <h2 className="font-semibold text-navy">Add line</h2>
                <label className="block text-sm font-medium">
                  Account
                  <select className="input mt-1.5" required value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    <option value="">Choose an account</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Debit
                  <input className="input mt-1.5" inputMode="decimal" value={debit} onChange={(e) => setDebit(e.target.value)} />
                </label>
                <label className="block text-sm font-medium">
                  Credit
                  <input className="input mt-1.5" inputMode="decimal" value={credit} onChange={(e) => setCredit(e.target.value)} />
                </label>
                <label className="block text-sm font-medium">
                  Description
                  <input className="input mt-1.5" value={description} onChange={(e) => setDescription(e.target.value)} />
                </label>
                <button type="submit" className="btn-primary w-full" disabled={busy || !accountId}>
                  Add line
                </button>
              </form>
            )}

            <div className={`card overflow-x-auto p-0 ${isDraft ? "lg:col-span-2" : "lg:col-span-3"}`}>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-navy-100 text-neutral-600">
                  <tr>
                    <th className="px-4 py-3 font-medium">Account</th>
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 text-right font-medium">Debit</th>
                    <th className="px-4 py-3 text-right font-medium">Credit</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-neutral-600">
                        No lines yet. Add at least two lines.
                      </td>
                    </tr>
                  )}
                  {lines.map((l) => (
                    <tr key={l.id} className="border-b border-neutral-200 last:border-0">
                      <td className="px-4 py-3 font-mono">
                        {l.expand?.account?.code} · {l.expand?.account?.name}
                      </td>
                      <td className="px-4 py-3">{l.description}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{Number(l.debit_minor) ? fromMinor(l.debit_minor) : ""}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{Number(l.credit_minor) ? fromMinor(l.credit_minor) : ""}</td>
                      <td className="px-4 py-3 text-right">
                        {isDraft && (
                          <button onClick={() => removeLine(l.id)} className="text-xs text-red-700 hover:underline">
                            Remove
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {lines.length > 0 && (
                  <tfoot className="font-semibold">
                    <tr>
                      <td className="px-4 py-3" colSpan={2}>
                        Totals
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{fromMinor(totalDebit)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{fromMinor(totalCredit)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
