import React, { useEffect, useState, useCallback } from 'react';
import { Bell, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { supabase } from '../supabaseClient';

export default function RinkAlertsAndStatusPanel({ rinkId, rinkName, compact = false }) {
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [sessionStatus, setSessionStatus] = useState('ON_TIME');
  const [note, setNote] = useState('');
  const [recentReports, setRecentReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadReports = useCallback(async () => {
    if (!rinkId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('rink_alerts')
        .select('*')
        .eq('rink_id', rinkId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(3);

      if (!error && Array.isArray(data)) {
        setRecentReports(data);
      }
    } catch (err) {
      console.error('Error loading rink alerts panel:', err);
    } finally {
      setLoading(false);
    }
  }, [rinkId]);

  useEffect(() => {
    loadReports();
    try {
      const saved = JSON.parse(localStorage.getItem('mrr_alert_subs_v1') || '[]');
      setAlertsEnabled(Array.isArray(saved) && saved.includes(String(rinkId)));
    } catch {
      setAlertsEnabled(false);
    }
  }, [rinkId, loadReports]);

  const handleToggleAlerts = () => {
    const next = !alertsEnabled;
    setAlertsEnabled(next);
    try {
      const saved = JSON.parse(localStorage.getItem('mrr_alert_subs_v1') || '[]');
      const current = new Set(Array.isArray(saved) ? saved.map(String) : []);
      if (next) {
        current.add(String(rinkId));
        setFeedback(`Alerts on for ${rinkName || 'this rink'}.`);
      } else {
        current.delete(String(rinkId));
        setFeedback(`Alerts off for ${rinkName || 'this rink'}.`);
      }
      localStorage.setItem('mrr_alert_subs_v1', JSON.stringify(Array.from(current)));
    } catch {
      setFeedback(next ? 'Alerts on.' : 'Alerts off.');
    }
  };

  const handleReportStatus = async (e) => {
    e.preventDefault();
    if (!rinkId || submitting) return;

    setSubmitting(true);
    setFeedback('');
    try {
      const statusLabel =
        sessionStatus === 'CANCELED'
          ? 'Session Canceled'
          : sessionStatus === 'DELAYED'
          ? 'Session Delayed'
          : 'Session On Time';

      const cleanNote = note.trim();
      const message = cleanNote
        ? `${statusLabel}: ${cleanNote} [3h] · 1 parent`
        : `${statusLabel} [3h] · 1 parent`;

      const { error } = await supabase.from('rink_alerts').insert([
        {
          rink_id: rinkId,
          category: 'Operations',
          message,
          score_impact: sessionStatus === 'CANCELED' ? -3 : sessionStatus === 'DELAYED' ? -2 : 0,
          status: 'active',
        },
      ]);

      if (error) throw error;

      setNote('');
      setFeedback(`Posted "${statusLabel}".`);
      await loadReports();
    } catch (err) {
      setFeedback(`Could not post status: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`rounded-xl border border-white/10 bg-black/25 text-xs text-zinc-200 ${compact ? 'p-2.5 space-y-2' : 'p-3 space-y-2.5'}`}>
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <Bell className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="font-extrabold uppercase tracking-wider text-cyan-300 text-[10px]">
            Live Session Status
          </span>
        </div>

        <div className="flex items-center gap-1">
          {[
            {
              id: 'ON_TIME',
              label: 'On Time',
              activeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
            },
            {
              id: 'DELAYED',
              label: 'Delayed',
              activeClass: 'bg-amber-400/20 text-amber-200 border-amber-400/50',
            },
            {
              id: 'CANCELED',
              label: 'Canceled',
              activeClass: 'bg-rose-500/20 text-rose-200 border-rose-400/50',
            },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSessionStatus(opt.id)}
              className={`px-2 py-1 rounded-lg font-bold border text-[10px] transition ${
                sessionStatus === opt.id
                  ? opt.activeClass
                  : 'bg-black/30 text-zinc-400 border-white/10 hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          ))}

          <button
            type="button"
            onClick={handleToggleAlerts}
            className={`px-2.5 py-1 rounded-lg font-extrabold text-[10px] border transition active:scale-95 ${
              alertsEnabled
                ? 'bg-cyan-400 text-zinc-950 border-cyan-300'
                : 'bg-white/5 hover:bg-white/10 text-zinc-300 border-white/15'
            }`}
          >
            {alertsEnabled ? 'Alerts On' : 'Alerts'}
          </button>
        </div>
      </div>

      <form onSubmit={handleReportStatus} className="flex gap-1.5">
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Session note (e.g. 6:30 PM Stick & Puck)..."
          className="flex-1 min-w-0 rounded-lg bg-black/40 border border-white/10 px-2.5 py-1.5 text-[11px] text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-400/50"
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-zinc-950 font-extrabold text-[11px] shrink-0 transition"
        >
          {submitting ? '...' : 'Post'}
        </button>
      </form>

      {feedback && (
        <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 rounded-lg px-2.5 py-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {recentReports.length > 0 && (
        <div className="space-y-1 pt-1 border-t border-white/[0.07]">
          <div className="flex items-center justify-between text-[10px] text-zinc-400">
            <span className="font-bold uppercase tracking-wider">Active Reports</span>
            <button
              type="button"
              onClick={loadReports}
              className="inline-flex items-center gap-1 hover:text-white"
            >
              <RefreshCw className={`w-2.5 h-2.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
          {recentReports.map((rep) => (
            <div
              key={rep.id}
              className="flex items-start gap-1.5 rounded-lg bg-black/30 border border-white/[0.06] px-2.5 py-1.5 text-[11px]"
            >
              <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
              <span className="text-zinc-200 break-words">{rep.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
