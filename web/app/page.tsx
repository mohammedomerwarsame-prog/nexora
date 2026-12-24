import Link from "next/link";

const SECTORS = [
  "Small and medium businesses",
  "Large companies",
  "Schools and universities",
  "Hotels",
  "Banks and financial institutions",
  "Fuel stations",
  "Retail and wholesale",
  "Manufacturing",
  "Construction and real estate",
];

export default function HomePage() {
  return (
    <main>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="text-xl font-bold tracking-wide text-navy">NEXORA</span>
        <Link href="/login" className="btn-primary">
          Sign in
        </Link>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-16 pt-12">
        <p className="text-sm font-semibold uppercase tracking-widest text-teal">International ERP</p>
        <h2 className="mt-3 max-w-3xl text-5xl font-bold leading-tight tracking-tight text-navy">
          One Platform. Every Business.
        </h2>
        <p className="mt-5 max-w-2xl text-lg text-neutral-600">
          Double-entry accounting, multi-company and multi-branch operations, and sector modules, built on one secure
          database.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/login" className="btn-primary">
            Sign in to NEXORA
          </Link>
          <Link href="/dashboard" className="btn-ghost">
            Open dashboard
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16">
        <h3 className="text-sm font-semibold uppercase tracking-widest text-neutral-600">Built for</h3>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {SECTORS.map((s) => (
            <li key={s} className="card !p-4 text-sm font-medium text-navy">
              {s}
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t border-navy-100 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-6 text-sm text-neutral-600">
          Phase 1: foundation (design system, sign-in, dashboard). Accounting modules follow in later phases.
        </div>
      </footer>
    </main>
  );
}
