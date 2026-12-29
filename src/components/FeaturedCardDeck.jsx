import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { FeaturedRinkCard } from './RinkCard.jsx';

const SWIPE_THRESHOLD = 72;

export function FeaturedCardDeck({ rinks, watchedIds, onSelect, onToggleWatch }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startRef = useRef(null);
  const movedRef = useRef(false);

  if (rinks.length === 0) return null;

  const safeIndex = activeIndex % rinks.length;
  const goNext = () => setActiveIndex((i) => (i + 1) % rinks.length);
  const goPrev = () => setActiveIndex((i) => (i - 1 + rinks.length) % rinks.length);
  const visibleLayers = Math.min(3, rinks.length);
  const ordered = Array.from({ length: visibleLayers }, (_, layer) => {
    const idx = (safeIndex + layer) % rinks.length;
    return { rink: rinks[idx], layer };
  }).reverse();

  const handlePointerDown = (e) => {
    if (e.target.closest('button')) return;
    startRef.current = { x: e.clientX, y: e.clientY, locked: null };
    movedRef.current = false;
    setIsDragging(false);
  };

  const handlePointerMove = (e) => {
    const start = startRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!start.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      start.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (start.locked === 'x') {
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsDragging(true);
      }
    }
    if (start.locked === 'x') {
      movedRef.current = true;
      setDragX(dx);
    }
  };

  const finishDrag = () => {
    const start = startRef.current;
    startRef.current = null;
    if (!start) return;
    if (start.locked === 'x') {
      if (dragX <= -SWIPE_THRESHOLD) goNext();
      else if (dragX >= SWIPE_THRESHOLD) goPrev();
    }
    setDragX(0);
    setIsDragging(false);
  };

  const progress = Math.min(1, Math.abs(dragX) / 160);

  return (
    <div className="space-y-3">
      <div className="relative" style={{ paddingBottom: visibleLayers === 3 ? '28px' : visibleLayers === 2 ? '16px' : '0px' }}>
        {ordered.map(({ rink, layer }) => {
          const isTop = layer === 0;
          const offsetY = Math.max(0, layer * 14 - (isTop ? 0 : progress * 14));
          const scale = Math.min(1, 1 - layer * 0.045 + (isTop ? 0 : progress * 0.045));
          const rotate = isTop ? dragX * 0.025 : 0;
          const translateX = isTop ? dragX : 0;
          const opacity = isTop ? 1 : Math.min(1, 1 - layer * 0.14 + progress * 0.14);

          return (
            <div
              key={rink.id}
              onPointerDown={isTop ? handlePointerDown : undefined}
              onPointerMove={isTop ? handlePointerMove : undefined}
              onPointerUp={isTop ? finishDrag : undefined}
              onPointerCancel={isTop ? finishDrag : undefined}
              onClick={!isTop ? () => goNext() : undefined}
              style={{
                transform: `translate3d(${translateX}px, ${offsetY}px, 0) scale(${scale}) rotate(${rotate}deg)`,
                opacity,
                zIndex: visibleLayers - layer,
                transition: isDragging ? 'none' : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease',
              }}
              className={`${isTop ? 'relative touch-pan-y select-none cursor-grab active:cursor-grabbing' : 'absolute inset-x-0 top-0 cursor-pointer'} rounded-2xl ${layer === 0 ? 'shadow-lg shadow-slate-950/15 dark:shadow-slate-950/55' : 'shadow-md shadow-slate-950/10 dark:shadow-slate-950/40'}`}
            >
              <FeaturedRinkCard
                rink={rink}
                isWatched={watchedIds.includes(rink.id)}
                onSelect={(r) => {
                  if (movedRef.current) {
                    movedRef.current = false;
                    return;
                  }
                  if (isTop) onSelect(r);
                  else goNext();
                }}
                onToggleWatch={onToggleWatch}
              />
            </div>
          );
        })}
      </div>
      {rinks.length > 1 && (
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {rinks.map((r, idx) => (
              <button
                key={r.id}
                type="button"
                aria-label={`Show featured arena ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-1.5 rounded-full transition-all duration-200 ${idx === safeIndex ? 'w-5 bg-[var(--accent)]' : 'w-1.5 bg-[var(--border-line)] hover:bg-[var(--text-muted)]'}`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-mono tabular-nums text-xs text-[var(--text-muted)] mr-1">
              {safeIndex + 1} / {rinks.length}
            </span>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous featured arena"
              className="min-h-8 min-w-8 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--text-ink)] hover:border-[var(--accent)]/50 flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next featured arena"
              className="min-h-8 min-w-8 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--text-ink)] hover:border-[var(--accent)]/50 flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}