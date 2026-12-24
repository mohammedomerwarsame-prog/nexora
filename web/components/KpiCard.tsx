type Props = {
  label: string;
  value: number | null;
  hint: string;
};

export default function KpiCard({ label, value, hint }: Props) {
  return (
    <div className="card">
      <p className="text-sm font-medium text-neutral-600">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-navy">
        {value === null ? "—" : value.toLocaleString()}
      </p>
      <p className="mt-1 text-xs text-neutral-400">{hint}</p>
    </div>
  );
}
