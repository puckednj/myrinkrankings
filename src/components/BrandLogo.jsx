export function BrandLogo({ onClick }) {
  const content = (
    <>
      <span
        aria-hidden="true"
        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 dark:bg-sky-400 shadow-xs"
      >
        <svg viewBox="0 0 32 32" fill="none" className="h-6 w-6 text-sky-400 dark:text-slate-950">
          <rect x="3.5" y="7.5" width="25" height="17" rx="6" stroke="currentColor" strokeWidth="2.2" />
          <line x1="11.5" y1="8.5" x2="11.5" y2="23.5" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.45" />
          <line x1="20.5" y1="8.5" x2="20.5" y2="23.5" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.45" />
          <line x1="16" y1="8" x2="16" y2="24" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="16" cy="16" r="3" className="fill-slate-900 dark:fill-sky-400" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </span>
      <span className="flex flex-col leading-none text-left min-w-0">
        <span className="font-display text-[17px] tracking-tight whitespace-nowrap text-[var(--text-ink)]">
          <strong className="font-extrabold">MyRink</strong>
          <span className="font-medium text-[var(--text-muted)]">Rankings</span>
        </span>
        <span className="text-xs font-medium text-[var(--text-muted)] mt-0.5 whitespace-nowrap leading-tight">
          Live arena guide
        </span>
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-2.5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-xl pr-1"
      >
        {content}
      </button>
    );
  }
  return <div className="inline-flex items-center gap-2.5 shrink-0">{content}</div>;
}