// Money is stored as integer minor units (cents). These helpers convert to and from the screen.
// Assumes 2 decimal places. Multi-currency support with other decimal counts comes later.

export function toMinor(value: string): number | null {
  const n = Number(value);
  if (value.trim() === "" || !Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function fromMinor(minor: number | undefined | null): string {
  return ((minor ?? 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const today = () => new Date().toISOString().slice(0, 10);
