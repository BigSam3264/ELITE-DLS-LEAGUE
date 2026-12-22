export function Footer() {
  return (
    <footer className="border-t border-[var(--color-line)] bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-[var(--color-ink-subtle)] sm:px-6 lg:px-8">
        <span className="font-display font-bold tracking-tight text-[var(--color-navy)]">
          Elite Dream League Soccer
        </span>
        <span className="font-mono-num">Season 2026 · Kickoff Sunday, Dec 20</span>
      </div>
    </footer>
  );
}
