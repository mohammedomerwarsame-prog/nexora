"use client";

import { useEffect, useState } from "react";
import { pb } from "@/lib/pb";
import { errorText } from "@/lib/errors";

export type Company = { id: string; name: string; base_currency: string };

// Finds the company the signed-in user belongs to (first active membership).
export function useCompany() {
  const [company, setCompany] = useState<Company | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userId = pb.authStore.model?.id as string | undefined;
    if (!userId) {
      setError("Sign in to continue.");
      setLoading(false);
      return;
    }
    pb.collection("memberships")
      .getList(1, 1, { filter: `user = "${userId}" && status = "active"`, expand: "company" })
      .then((res) => {
        const m = res.items[0];
        const c = m?.expand?.company as { id: string; name: string; base_currency: string } | undefined;
        if (!c) {
          setError("You are not a member of any company yet. Ask an administrator to add you.");
          return;
        }
        setCompany({ id: c.id, name: c.name, base_currency: c.base_currency });
      })
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, []);

  return { company, error, loading };
}
