import { ExternalLink, ShoppingBag } from 'lucide-react';

export function DetailPartnerSection({ rink, onOpenDisclosure, onAction }) {
  if (rink.pro_shop_tier > 1) return null;

  return (
    <section className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-[var(--text-ink)]">Gear backup</h3>
        <button
          type="button"
          onClick={onOpenDisclosure}
          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-ink)] underline decoration-[var(--border-line)] underline-offset-2"
        >
          Partner link
        </button>
      </div>
      <div className="rounded-2xl border border-[var(--border-line)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--text-ink)] truncate">Backup Gear &amp; Tape</p>
            <p className="text-xs text-[var(--text-muted)] truncate">
              No on-site shop or sharpening · Order essentials online
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onAction('Backup gear affiliate link placeholder')}
          className="min-h-9 px-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-line)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--text-ink)] inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          <span>Shop</span>
          <ExternalLink className="w-3 h-3" />
        </button>
      </div>
    </section>
  );
}