"use client";

import { FormEvent, useEffect, useState } from "react";
import type { RecordModel } from "pocketbase";
import AppShell from "@/components/AppShell";
import { useCompany } from "@/lib/useCompany";
import { pb } from "@/lib/pb";
import { errorText } from "@/lib/errors";

const TYPES = ["asset", "liability", "equity", "revenue", "expense"] as const;
// Assets and expenses increase on the debit side; the others on the credit side.
const normalBalanceFor = (type: string) => (type === "asset" || type === "expense" ? "debit" : "credit");

export default function AccountsPage() {
  const { company, error: companyError, loading } = useCompany();
  const [accounts, setAccounts] = useState<RecordModel[]>([]);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<string>("asset");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(companyId: string) {
    const items = await pb.collection("accounts").getFullList({ filter: `company = "${companyId}"`, sort: "code" });
    setAccounts(items);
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
      await pb.collection("accounts").create({
        company: company.id,
        code: code.trim(),
        name: name.trim(),
        type,
        normal_balance: normalBalanceFor(type),
        is_active: true,
      });
      setCode("");
      setName("");
      await load(company.id);
      setMessage("Account created.");
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(a: RecordModel) {
    setMessage(null);
    try {
      await pb.collection("accounts").update(a.id, { is_active: !a.is_active });
      if (company) await load(company.id);
    } catch (err) {
      setMessage(errorText(err));
    }
  }

  return (
    <AppShell title="Chart of Accounts">
      {(companyError || (!loading && !company)) && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {companyError}
        </p>
      )}
      {loading && <p className="text-sm text-neutral-600">Loading…</p>}

      {company && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={create} className="card h-fit space-y-4">
            <h2 className="font-semibold text-navy">New account</h2>
            <label className="block text-sm font-medium">
              Code
              <input className="input mt-1.5" required value={code} onChange={(e) => setCode(e.target.value)} />
            </label>
            <label className="block text-sm font-medium">
              Name
              <input className="input mt-1.5" required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="block text-sm font-medium">
              Type
              <select className="input mt-1.5" value={type} onChange={(e) => setType(e.target.value)}>
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t[0].toUpperCase() + t.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy ? "Saving…" : "Add account"}
            </button>
            {message && <p className="text-sm text-neutral-600">{message}</p>}
          </form>

          <div className="card lg:col-span-2 overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-navy-100 text-neutral-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Normal</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {accounts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-neutral-600">
                      No accounts yet. Add your first account.
                    </td>
                  </tr>
                )}
                {accounts.map((a) => (
                  <tr key={a.id} className="border-b border-neutral-200 last:border-0">
                    <td className="px-4 py-3 font-mono">{a.code}</td>
                    <td className="px-4 py-3">{a.name}</td>
                    <td className="px-4 py-3 capitalize">{a.type}</td>
                    <td className="px-4 py-3 capitalize">{a.normal_balance}</td>
                    <td className="px-4 py-3">{a.is_active ? "Active" : "Inactive"}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => toggleActive(a)} className="btn-ghost !py-1 !text-xs">
                        {a.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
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
