// Turns a PocketBase error into a message a person can read.
export function errorText(err: unknown): string {
  const e = err as {
    message?: string;
    response?: { message?: string; data?: Record<string, { message?: string }> };
  };
  const data = e?.response?.data;
  if (data) {
    for (const v of Object.values(data)) {
      if (v && typeof v.message === "string") return v.message;
    }
  }
  return e?.response?.message ?? e?.message ?? "Something went wrong.";
}
