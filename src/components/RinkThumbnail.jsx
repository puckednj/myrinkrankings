import { useState } from 'react';

export function RinkThumbnail({ rink, className = '', size = 'md' }) {
  const [failed, setFailed] = useState(false);
  const hasPhoto = Boolean(rink.exterior_image_url) && !failed;

  if (hasPhoto) {
    return (
      <img
        src={rink.exterior_image_url}
        alt={`${rink.name} arena`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`object-cover bg-[var(--bg-subtle)] ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={rink.name}
      className={`relative overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-sky-950 text-white flex items-center justify-center ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 120 80" className="absolute inset-0 w-full h-full opacity-20" preserveAspectRatio="xMidYMid slice">
        <rect x="8" y="8" width="104" height="64" rx="18" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <line x1="60" y1="8" x2="60" y2="72" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="60" cy="40" r="10" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <line x1="38" y1="8" x2="38" y2="72" stroke="#38bdf8" strokeWidth="1.5" />
        <line x1="82" y1="8" x2="82" y2="72" stroke="#38bdf8" strokeWidth="1.5" />
      </svg>
      {size === 'hero' ? (
        <div className="relative z-10 text-center px-6">
          <span className="font-mono text-4xl font-bold tracking-tight text-sky-300/90">{rink.short_code}</span>
        </div>
      ) : (
        <span className={`relative z-10 font-mono font-bold tracking-tight text-sky-200 ${size === 'sm' ? 'text-sm' : 'text-lg'}`}>
          {rink.short_code}
        </span>
      )}
    </div>
  );
}