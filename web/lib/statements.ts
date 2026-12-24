import type { RecordModel } from "pocketbase";
import { pb } from "@/lib/pb";

// Reads accounts and POSTED journal lines only. Net = total debit - total credit per account.
export async function postedBalances(companyId: string, opts: { from?: string; to?: string } = {}) {
  const parts = [`company = "${companyId}"`, `entry.status = "posted"`];
  if (opts.from) parts.push(`entry.entry_date >= "${opts.from}"`);
  if (opts.to) parts.push(`entry.entry_date <= "${opts.to}"`);

  const [accounts, lines] = await Promise.all([
    pb.collection("accounts").getFullList({ filter: `company = "${companyId}"`, sort: "code" }),
    pb.collection("journal_lines").getFullList({
      filter: parts.join(" && "),
      fields: "account,debit_minor,credit_minor",
    }),
  ]);

  const net = new Map<string, number>();
  for (const l of lines as RecordModel[]) {
    const v = Number(l.debit_minor ?? 0) - Number(l.credit_minor ?? 0);
    net.set(l.account, (net.get(l.account) ?? 0) + v);
  }
  return { accounts: accounts as RecordModel[], net };
}

export const yearStart = () => `${new Date().getFullYear()}-01-01`;
