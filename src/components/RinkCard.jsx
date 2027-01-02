import { Heart, MapPin } from 'lucide-react';
import { formatSheets, formatShopShort, getScoreLabel } from '../lib/rinkData.js';
import { RinkThumbnail } from './RinkThumbnail.jsx';

export function FeaturedRinkCard({ rink, isWatched, onSelect, onToggleWatch }) {
  const scoreInfo = getScoreLabel(rink.live_score);

  return (
    <article
      onClick={() => onSelect(rink)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(rink);
        }
      }}
      className="group w-full rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] overflow-hidden text-left transition-colors duration-150 hover:border-[var(--accent)]/50 cursor-pointer active:scale-[0.99]"
    >
      <div className="relative h-44 w-full overflow-hidden">
        <RinkThumbnail rink={rink} className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]" />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWatch(rink);
          }}
          aria-label={isWatched ? `Remove ${rink.name} from saved` : `Save ${rink.name}`}
          className="absolute top-2.5 right-2.5 min-h-10 min-w-10 rounded-full bg-slate-950/55 backdrop-blur-sm text-white flex items-center justify-center hover:bg-slate-950/75 transition-colors"
        >
          <Heart className={`w-4 h-4 ${isWatched ? 'fill-sky-400 text-sky-400' : ''}`} />
        </button>
      </div>
      <div className="p-3.5 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--text-ink)] truncate">{rink.name}</h3>
          <span className={`font-mono tabular-nums text-sm font-bold shrink-0 ${scoreInfo.textClass}`}>
            {rink.live_score}
          </span>
        </div>
        <p className="text-xs text-[var(--text-muted)] flex items-center gap-1 truncate">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {rink.city}, {rink.state} · {formatSheets(rink)}
          </span>
        </p>
        <p className="text-xs text-[var(--text-body)] pt-1 border-t border-[var(--border-hairline)] truncate">
          {rink.streaming_provider === 'None' ? 'No stream' : rink.streaming_provider} · {formatShopShort(rink)} · {rink.inside_temp_rating}
        </p>
      </div>
    </article>
  );
}

export function CompactRinkRow({ rink, rank, isWatched, alerts = [], showDistance = false, onSelect, onToggleWatch }) {
  const scoreInfo = getScoreLabel(rink.live_score);
  const delta = rink.live_score - rink.baseline_score;
  const issue = alerts.find((a) => a.score_impact < 0);

  return (
    <article
      onClick={() => onSelect(rink)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(rink);
        }
      }}
      className="group flex items-center gap-3.5 rounded-2xl border border-[var(--border-line)] bg-[var(--bg-surface)] p-2.5 sm:p-3 text-left transition-colors duration-150 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-[var(--bg-hover)] cursor-pointer active:scale-[0.99]"
    >
      <RinkThumbnail rink={rink} size="sm" className="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-xl shrink-0" />
      <div className="flex-1 min-w-0 py-0.5 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-[15px] font-bold text-[var(--text-ink)] truncate leading-snug group-hover:text-[var(--accent-text)] transition-colors">
              {rank ? (
                <span className="font-mono tabular-nums text-[var(--text-muted)] font-medium mr-1.5">
                  {rank}.
                </span>
              ) : null}
              {rink.name}
            </h3>
            <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
              {rink.city}, {rink.state} ·{' '}
              {showDistance && Number.isFinite(rink.distance_miles) ? (
                <span className="font-mono tabular-nums font-medium text-[var(--accent-text)]">
                  {rink.distance_miles.toFixed(1)} mi
                </span>
              ) : (
                formatSheets(rink)
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatch(rink);
            }}
            aria-label={isWatched ? `Remove ${rink.name} from saved` : `Save ${rink.name}`}
            className="min-h-10 min-w-10 -mr-1.5 -mt-1.5 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
          >
            <Heart className={`w-4 h-4 ${isWatched ? 'fill-sky-500 text-sky-500' : ''}`} />
          </button>
        </div>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <p className="text-xs text-[var(--text-body)] truncate">
            {issue ? (
              <span className="font-medium text-amber-700 dark:text-amber-400">{issue.message}</span>
            ) : (
              <span>{formatShopShort(rink)} · {rink.inside_temp_rating}</span>
            )}
          </p>
          <div className="flex items-baseline gap-1 shrink-0">
            <span className={`font-mono tabular-nums text-base font-bold ${scoreInfo.textClass}`}>
              {rink.live_score}
            </span>
            {delta !== 0 ? (
              <span className={`font-mono tabular-nums text-xs font-medium ${delta > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                {delta > 0 ? `+${delta}` : delta}
              </span>
            ) : (
              <span className="font-mono tabular-nums text-xs text-[var(--text-muted)]">/100</span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}