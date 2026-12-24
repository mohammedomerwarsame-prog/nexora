"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import KpiCard from "@/components/KpiCard";
import { pb } from "@/lib/pb";

// Counts come straight from the database. Nothing here is sample data.
const METRICS: { key: string; label: string; collection: string; filter?: string; hint: string }[] = [
  { key: "entries", label: "Journal entries", collection: "journal_entries", hint: "All entries" },
  { key: "drafts", label: "Draft entries", collection: "journal_entries", filter: 'status = "draft"', hint: "Not yet posted" },
  {
    key: "open_invoices",
    label: "Open sales invoices",
    collection: "sales_invoices",
    filter: 'status = "sent" || status = "partially_paid"',
    hint: "Awaiting payment",
  },
  {
    key: "open_bills",
    label: "Open purchase bills",
    collection: "purchase_bills",
    filter: 'status = "approved" || status = "partially_paid"',
    hint: "Awaiting payment",
  },
  { key: "customers", label: "Customers", collection: "customers", hint: "All customers" },
  {
    key: "employees",
    label: "Active employees",
    collection: "employees",
    filter: 'employment_status = "active"',
    hint: "Currently employed",
  },
];

export default function DashboardPage() {
  const router = useRouter();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pb.authStore.isValid) {
      router.replace("/login");
      return;
    }
    Promise.all(
      METRICS.map(async (m) => {
        const res = await pb
          .collection(m.collection)
          .getList(1, 1, m.filter ? { filter: m.filter } : undefined);
        return [m.key, res.totalItems] as const;
      }),
    )
      .then((pairs) => setCounts(Object.fromEntries(pairs)))
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : "Could not load dashboard data.");
      })
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <AppShell title="Dashboard">
      {error && (
        <p role="alert" className="mb-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {METRICS.map((m) => (
          <KpiCard
            key={m.key}
            label={m.label}
            hint={m.hint}
            value={loading || error ? null : (counts[m.key] ?? 0)}
          />
        ))}
      </section>
      <p className="mt-6 text-sm text-neutral-600">
        Financial totals (revenue, cash flow, charts) appear after the accounting engine is built in Phase 3. Until
        then, this page shows record counts only.
      </p>
    </AppShell>
  );
}
