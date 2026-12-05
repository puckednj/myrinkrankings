import React, { useEffect, useState, useCallback } from 'react';
import { Bell, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { supabase } from '../supabaseClient';

export default function RinkAlertsAndStatusPanel({ rinkId, rinkName }) {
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
        .limit(5);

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
        setFeedback(`Rink alerts turned ON for ${rinkName || 'this rink'}.`);
      } else {
        current.delete(String(rinkId));
        setFeedback(`Rink alerts turned OFF for ${rinkName || 'this rink'}.`);
      }
      localStorage.setItem('mrr_alert_subs_v1', JSON.stringify(Array.from(current)));
    } catch {
      setFeedback(next ? 'Rink alerts turned ON.' : 'Rink alerts turned OFF.');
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
      setFeedback(`Submitted "${statusLabel}" for ${rinkName || 'this rink'}.`);
      await loadReports();
    } catch (err) {
      setFeedback(`Could not submit status: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#14171D] p-4 space-y-3.5 text-xs text-zinc-200">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-cyan-400 shrink-0" />
          <div>
            <h3 className="font-extrabold uppercase tracking-wider text-cyan-300 text-[11px]">
              Rink Alerts &amp; Live Session Status
            </h3>
            <p className="text-[11px] text-zinc-400">
              Follow alerts or report a live session delay/cancellation
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleAlerts}
          className={`px-3 py-1.5 rounded-full font-extrabold text-[11px] border transition active:scale-95 ${
            alertsEnabled
              ? 'bg-cyan-400 text-zinc-950 border-cyan-300'
              : 'bg-white/5 hover:bg-white/10 text-zinc-200 border-white/15'
          }`}
        >
          {alertsEnabled ? 'Alerts On' : 'Enable Alerts'}
        </button>
      </div>

      <form onSubmit={handleReportStatus} className="space-y-2">
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'ON_TIME', label: 'On Time' },
            { id: 'DELAYED', label: 'Delayed' },
            { id: 'CANCELED', label: 'Canceled' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSessionStatus(opt.id)}
              className={`py-2 px-2 rounded-xl font-bold border text-[11px] transition ${
                sessionStatus === opt.id
                  ? 'bg-amber-400/20 text-amber-200 border-amber-400/50'
                  : 'bg-black/30 text-zinc-400 border-white/10 hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional session/time note (e.g. 6:30 PM Stick & Puck)..."
            className="flex-1 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-400/50"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-zinc-950 font-extrabold text-xs shrink-0 transition"
          >
            {submitting ? 'Sending...' : 'Post Status'}
          </button>
        </div>
      </form>

      {feedback && (
        <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 rounded-xl px-3 py-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="space-y-1.5 pt-1 border-t border-white/[0.07]">
        <div className="flex items-center justify-between text-[11px] text-zinc-400">
          <span className="font-bold uppercase tracking-wider">Recent Active Reports</span>
          <button
            type="button"
            onClick={loadReports}
            className="inline-flex items-center gap-1 hover:text-white"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {recentReports.length === 0 ? (
          <p className="text-[11px] text-zinc-500 py-1">No active reports logged for this rink yet.</p>
        ) : (
          recentReports.map((rep) => (
            <div
              key={rep.id}
              className="flex items-start gap-2 rounded-xl bg-black/30 border border-white/[0.06] px-3 py-2 text-[11px]"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span className="text-zinc-200 break-words">{rep.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}