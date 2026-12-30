import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { RinkThumbnail } from './RinkThumbnail.jsx';

const PRO_SHOP_OPTIONS = [
  { tier: 3, label: 'Full Pro Shop' },
  { tier: 2, label: 'Sharpening & Essentials' },
  { tier: 1, label: 'Only Essentials' },
  { tier: 0, label: 'No Pro Shop Available' },
];

const FOOD_OPTIONS = [
  'Full Restaurant',
  'Elevated Snack Bar',
  'Standard Rink Snack Bar',
  'Vending Only',
  'No Food Available',
];

const STREAMING_OPTIONS = [
  'LiveBarn',
  'Black Bear TV',
  'FloHockey',
  'NFHS Network',
  'Hudl TV',
  'None',
];

const VENUE_TYPES = [
  'Commercial',
  'Municipal',
  'Prep School',
  'College',
  'Private Club',
  'Outdoor',
];

const TEMP_OPTIONS = ['Comfortable', 'Standard Temp', 'Chilly', 'Freezing'];

function mapFoodToOption(food) {
  const f = (food || '').toLowerCase();
  if (/restaurant|sit-down/.test(f)) return 'Full Restaurant';
  if (/elevated/.test(f)) return 'Elevated Snack Bar';
  if (/standard|snack bar/.test(f)) return 'Standard Rink Snack Bar';
  if (/vending|grab|coffee/.test(f)) return 'Vending Only';
  return 'No Food Available';
}

export function AdminConsoleModal({
  rinks,
  pendingSubmissions = [],
  closureFlags = [],
  adminUnlocked = false,
  contained = false,
  onUnlock,
  onClose,
  onApproveSubmission,
  onDismissSubmission,
  onConfirmClosure,
  onDismissClosure,
  onSaveRink,
  onUploadPhoto,
}) {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [editorExpanded, setEditorExpanded] = useState(true);
  const [onlyMissingPhotos, setOnlyMissingPhotos] = useState(false);
  const [selectedRinkId, setSelectedRinkId] = useState(() => String(rinks[0]?.id ?? ''));
  const [draft, setDraft] = useState(() =>
    rinks[0] ? { ...rinks[0], amenity_hours: { ...(rinks[0].amenity_hours || {}) } } : null
  );
  const [uploadError, setUploadError] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const fileInputRef = useRef(null);

  const sortedRinks = useMemo(
    () =>
      [...rinks]
        .filter((r) => (!onlyMissingPhotos ? true : !r.exterior_image_url))
        .sort((a, b) => (a.name || '').localeCompare(b.name || '')),
    [rinks, onlyMissingPhotos]
  );

  const missingPhotoCount = useMemo(
    () => rinks.filter((r) => !r.exterior_image_url).length,
    [rinks]
  );

  useEffect(() => {
    const match = rinks.find((r) => String(r.id) === String(selectedRinkId)) ?? sortedRinks[0] ?? null;
    if (match && (!draft || String(draft.id) !== String(match.id))) {
      setDraft({
        ...match,
        amenity_hours: { ...(match.amenity_hours || {}) },
      });
    } else if (!match) {
      setDraft(null);
    }
  }, [selectedRinkId, rinks.length]);

  const handlePinSubmit = (e) => {
    e.preventDefault();
    const ok = onUnlock ? onUnlock(pinInput.trim()) : false;
    if (!ok) {
      setPinError('Incorrect PIN. Please try again.');
      setPinInput('');
    } else {
      setPinError('');
    }
  };

  const handleSelectRink = (id) => {
    setSelectedRinkId(id);
    const match = rinks.find((r) => String(r.id) === String(id)) ?? null;
    setDraft(
      match
        ? {
            ...match,
            amenity_hours: { ...(match.amenity_hours || {}) },
          }
        : null
    );
    setUploadError(null);
    setJustSaved(false);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !draft) return;
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError('Please pick an image file (JPG, PNG, or WebP).');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Image must be under 10 MB.');
      e.target.value = '';
      return;
    }
    if (onUploadPhoto) {
      setUploadingPhoto(true);
      try {
        const publicUrl = await onUploadPhoto(draft.id, file);
        if (publicUrl) {
          setDraft((prev) => (prev ? { ...prev, exterior_image_url: publicUrl } : null));
        }
      } catch (err) {
        setUploadError(err?.message || 'Could not upload photo to storage.');
      } finally {
        setUploadingPhoto(false);
        e.target.value = '';
      }
      return;
    }
    e.target.value = '';
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    const nowLabel = new Date().toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });
    const updated = {
      ...draft,
      amenity_hours: {
        ...(draft.amenity_hours || {}),
        updated_at: nowLabel,
      },
    };
    try {
      await onSaveRink(updated);
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full min-h-10 rounded-xl border border-[var(--border-line)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]';
  const labelClass = 'text-[11px] font-medium text-[var(--text-muted)] block';

  return (
    <div
      onClick={onClose}
      className={`${
        contained
          ? 'absolute inset-0 items-end p-0'
          : 'fixed inset-0 items-end sm:items-center sm:p-4'
      } z-50 bg-slate-950/65 backdrop-blur-xs flex justify-center`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Founder Admin Console"
        onClick={(e) => e.stopPropagation()}
        className={`animate-sheet-in w-full flex flex-col border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-ink)] overflow-hidden shadow-xl ${
          contained
            ? 'max-h-[92%] rounded-t-3xl border-b-0'
            : 'max-w-lg max-h-[88vh] rounded-t-3xl sm:rounded-2xl'
        }`}
      >
        <div className={`pt-2.5 pb-1 flex justify-center shrink-0 ${contained ? '' : 'sm:hidden'}`}>
          <div className="w-10 h-1 rounded-full bg-[var(--border-line)]" />
        </div>

        <div className="px-5 pt-3 pb-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <h3 className="text-base font-bold tracking-tight text-[var(--text-ink)] truncate">
              Founder Admin Console
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-10 min-w-10 -mr-2 flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!adminUnlocked ? (
          <form onSubmit={handlePinSubmit} className="px-5 py-8 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--text-ink)]">Enter Founder PIN</p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Unlock to approve submissions, upload photos, and edit live rink specs.
              </p>
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="4-digit PIN"
              className="w-40 mx-auto block min-h-11 rounded-xl border border-[var(--border-line)] bg-[var(--bg-subtle)] px-4 text-center font-mono text-base tracking-widest text-[var(--text-ink)] focus:outline-none focus:border-[var(--accent)]"
            />
            {pinError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{pinError}</p>
            )}
            <button
              type="submit"
              className="w-full max-w-xs mx-auto block min-h-11 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-bold transition-colors"
            >
              Unlock Console
            </button>
          </form>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-4 pb-safe space-y-5">
            <section className="space-y-2">
              <h4 className="text-xs font-bold tracking-wide uppercase text-[var(--accent-text)]">
                Pending Submitted Rinks ({pendingSubmissions.length})
              </h4>
              {pendingSubmissions.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No pending rink submissions right now.
                </p>
              ) : (
                <div className="space-y-2">
                  {pendingSubmissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="rounded-xl border border-[var(--border-line)] bg-[var(--bg-subtle)] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-ink)] truncate">
                          {sub.name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {sub.city}, {sub.state} · {sub.sheets}{' '}
                          {Number(sub.sheets) === 1 ? 'sheet' : 'sheets'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onApproveSubmission(sub.id)}
                          className="min-h-8 px-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-semibold transition-colors"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissSubmission(sub.id)}
                          aria-label={`Dismiss ${sub.name}`}
                          className="min-h-8 min-w-8 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)] flex items-center justify-center transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-2">
              <h4 className="text-xs font-bold tracking-wide uppercase text-rose-600 dark:text-rose-400">
                Permanent Closure Flags ({closureFlags.length})
              </h4>
              {closureFlags.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No permanent closures awaiting review.
                </p>
              ) : (
                <div className="space-y-2">
                  {closureFlags.map((flag) => (
                    <div
                      key={flag.id}
                      className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-ink)] truncate">
                          {flag.rink_name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] truncate">
                          {flag.city}, {flag.state} · {flag.reason}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onConfirmClosure(flag.id, flag.rink_id)}
                          className="min-h-8 px-3 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors"
                        >
                          Mark closed
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissClosure(flag.id)}
                          className="min-h-8 px-2.5 rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-body)] hover:text-[var(--text-ink)] transition-colors"
                        >
                          Keep
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[var(--border-line)] bg-[var(--bg-subtle)] overflow-hidden">
              <button
                type="button"
                onClick={() => setEditorExpanded((v) => !v)}
                aria-expanded={editorExpanded}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)] transition-colors"
              >
                <div className="min-w-0">
                  <span className="text-xs font-bold tracking-wide uppercase text-[var(--accent-text)] block">
                    Edit Rink Info (Photos, Specs &amp; Hours)
                  </span>
                  {missingPhotoCount > 0 && (
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {missingPhotoCount}{' '}
                      {missingPhotoCount === 1 ? 'rink missing a photo' : 'rinks missing photos'}
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-body)] shrink-0">
                  <span>{editorExpanded ? 'Hide' : 'Expand'}</span>
                  {editorExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>

              {editorExpanded && draft && (
                <form
                  onSubmit={handleSave}
                  className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={labelClass}>
                        Select rink ({sortedRinks.length})
                      </span>
                      {missingPhotoCount > 0 && (
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-body)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={onlyMissingPhotos}
                            onChange={(e) => {
                              const next = e.target.checked;
                              setOnlyMissingPhotos(next);
                              if (next && draft.exterior_image_url) {
                                const firstMissing = [...rinks]
                                  .filter((r) => !r.exterior_image_url)
                                  .sort((a, b) => (a.name || '').localeCompare(b.name || ''))[0];
                                if (firstMissing) {
                                  handleSelectRink(firstMissing.id);
                                }
                              }
                            }}
                            className="rounded accent-[var(--accent)]"
                          />
                          <span>Missing photo only ({missingPhotoCount})</span>
                        </label>
                      )}
                    </div>
                    <select
                      value={draft.id}
                      onChange={(e) => handleSelectRink(e.target.value)}
                      className={inputClass}
                    >
                      {sortedRinks.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.city}, {r.state})
                          {!r.exterior_image_url ? '\u25cb ' : '\u2713 '}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-xl border border-[var(--border-line)] bg-[var(--bg-surface)] p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-ink)] inline-flex items-center gap-1.5">
                        <ImagePlus className="w-4 h-4 text-[var(--accent)]" />
                        <span>Exterior photo</span>
                      </span>
                      {draft.exterior_image_url && (
                        <button
                          type="button"
                          onClick={() => {
                            setDraft((prev) =>
                              prev ? { ...prev, exterior_image_url: '' } : null
                            );
                            setJustSaved(false);
                          }}
                          className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <RinkThumbnail
                        rink={draft}
                        size="sm"
                        className="w-24 h-16 rounded-lg shrink-0 border border-[var(--border-hairline)]"
                      />
                      <div className="flex-1 min-w-0 space-y-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={uploadingPhoto}
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full min-h-9 px-3 rounded-full border border-[var(--accent)] text-[var(--accent-text)] hover:bg-[var(--accent-soft)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {uploadingPhoto
                              ? 'Uploading…'
                              : draft.exterior_image_url
                              ? 'Replace photo'
                              : 'Upload photo'}
                          </span>
                        </button>
                        <input
                          type="url"
                          value={draft.exterior_image_url || ''}
                          onChange={(e) => {
                            setDraft((prev) =>
                              prev
                                ? { ...prev, exterior_image_url: e.target.value.trim() }
                                : null
                            );
                            setJustSaved(false);
                          }}
                          placeholder="Or paste image URL"
                          className="w-full min-h-8 rounded-lg border border-[var(--border-line)] bg-[var(--bg-subtle)] px-2.5 text-[11px] text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    </div>
                    {uploadError && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400">{uploadError}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="space-y-1">
                      <span className={labelClass}>Venue type</span>
                      <select
                        value={draft.facility_type || 'Commercial'}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, facility_type: e.target.value } : null
                          )
                        }
                        className={inputClass}
                      >
                        {VENUE_TYPES.map((vt) => (
                          <option key={vt} value={vt}>
                            {vt}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className={labelClass}>Sheets</span>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={draft.sheets || 1}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev
                              ? { ...prev, sheets: Math.max(1, Number(e.target.value) || 1) }
                              : null
                          )
                        }
                        className={inputClass}
                      />
                    </label>

                    <label className="space-y-1">
                      <span className={labelClass}>Pro shop</span>
                      <select
                        value={draft.pro_shop_tier ?? 0}
                        onChange={(e) => {
                          const tier = Number(e.target.value);
                          const label =
                            PRO_SHOP_OPTIONS.find((o) => o.tier === tier)?.label ||
                            'No Pro Shop Available';
                          setDraft((prev) =>
                            prev
                              ? { ...prev, pro_shop_tier: tier, pro_shop_status: label }
                              : null
                          );
                        }}
                        className={inputClass}
                      >
                        {PRO_SHOP_OPTIONS.map((o) => (
                          <option key={o.tier} value={o.tier}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className={labelClass}>Food</span>
                      <select
                        value={mapFoodToOption(draft.food_options)}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, food_options: e.target.value } : null
                          )
                        }
                        className={inputClass}
                      >
                        {FOOD_OPTIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className={labelClass}>Streaming</span>
                      <select
                        value={draft.streaming_provider || 'None'}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, streaming_provider: e.target.value } : null
                          )
                        }
                        className={inputClass}
                      >
                        {STREAMING_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s === 'None' ? 'No streaming' : s}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className={labelClass}>Inside temp</span>
                      <select
                        value={draft.inside_temp_rating || 'Standard Temp'}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, inside_temp_rating: e.target.value } : null
                          )
                        }
                        className={inputClass}
                      >
                        {TEMP_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--text-body)]">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.has_mini_rink)}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, has_mini_rink: e.target.checked } : null
                          )
                        }
                        className="rounded accent-[var(--accent)]"
                      />
                      <span>Has mini rink</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.is_outdoor_partial)}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, is_outdoor_partial: e.target.checked } : null
                          )
                        }
                        className="rounded accent-[var(--accent)]"
                      />
                      <span>Includes outdoor sheet</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.has_bar_restaurant)}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, has_bar_restaurant: e.target.checked } : null
                          )
                        }
                        className="rounded accent-[var(--accent)]"
                      />
                      <span>Bar / lounge</span>
                    </label>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)] block">
                      Contact
                    </span>
                    <label className="space-y-1 block">
                      <span className={labelClass}>Address</span>
                      <input
                        type="text"
                        value={draft.address || ''}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, address: e.target.value } : null
                          )
                        }
                        className={inputClass}
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="space-y-1">
                        <span className={labelClass}>Phone</span>
                        <input
                          type="tel"
                          value={draft.phone || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev ? { ...prev, phone: e.target.value } : null
                            )
                          }
                          placeholder="(555) 123-4567"
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className={labelClass}>Email</span>
                        <input
                          type="email"
                          value={draft.email || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev ? { ...prev, email: e.target.value } : null
                            )
                          }
                          placeholder="info@rink.com"
                          className={inputClass}
                        />
                      </label>
                    </div>
                    <label className="space-y-1 block">
                      <span className={labelClass}>Website</span>
                      <input
                        type="url"
                        value={draft.website || ''}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, website: e.target.value } : null
                          )
                        }
                        placeholder="https://..."
                        className={inputClass}
                      />
                    </label>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)] block">
                      Hours
                    </span>
                    <div className="grid grid-cols-1 gap-2">
                      <label className="space-y-1">
                        <span className={labelClass}>Rink / Building</span>
                        <input
                          type="text"
                          value={draft.amenity_hours?.building || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    amenity_hours: {
                                      ...(prev.amenity_hours || {}),
                                      building: e.target.value,
                                    },
                                  }
                                : null
                            )
                          }
                          placeholder="Daily 6:00 AM – 11:00 PM"
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className={labelClass}>Pro shop</span>
                        <input
                          type="text"
                          value={draft.amenity_hours?.pro_shop || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    amenity_hours: {
                                      ...(prev.amenity_hours || {}),
                                      pro_shop: e.target.value,
                                    },
                                  }
                                : null
                            )
                          }
                          placeholder="Mon–Fri 3–8 PM · Sat–Sun 8 AM–6 PM"
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className={labelClass}>Food &amp; snack bar</span>
                        <input
                          type="text"
                          value={draft.amenity_hours?.food || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    amenity_hours: {
                                      ...(prev.amenity_hours || {}),
                                      food: e.target.value,
                                    },
                                  }
                                : null
                            )
                          }
                          placeholder="Weekends 7 AM–8 PM"
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className={labelClass}>Restaurant</span>
                        <input
                          type="text"
                          value={draft.amenity_hours?.restaurant || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    amenity_hours: {
                                      ...(prev.amenity_hours || {}),
                                      restaurant: e.target.value,
                                    },
                                  }
                                : null
                            )
                          }
                          placeholder="Upstairs Pub & Restaurant hours"
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className={labelClass}>Bar / lounge</span>
                        <input
                          type="text"
                          value={draft.amenity_hours?.bar || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    amenity_hours: {
                                      ...(prev.amenity_hours || {}),
                                      bar: e.target.value,
                                    },
                                  }
                                : null
                            )
                          }
                          placeholder="Thu–Sun 12 PM–10 PM"
                          className={inputClass}
                        />
                      </label>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-11 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    {justSaved ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <span>{saving ? 'Saving…' : 'Save changes'}</span>
                    )}
                  </button>
                </form>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}