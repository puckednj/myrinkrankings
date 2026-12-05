export async function fetchUpcomingSessionsWithStatus(
  supabase,
  rinkIds = [],
  limit = 100
) {
  const nowIso = new Date().toISOString();

  let sessionsQuery = supabase
    .from("sessions")
    .select(
      "id, rink_id, title, session_type, session_date, start_time, end_time, start_at, end_at, availability_status"
    )
    .gte("end_at", nowIso)
    .order("start_at", { ascending: true })
    .limit(limit);

  if (rinkIds.length > 0) {
    sessionsQuery = sessionsQuery.in("rink_id", rinkIds);
  }

  const { data: sessions, error: sessionsError } = await sessionsQuery;
  if (sessionsError) throw sessionsError;
  if (!sessions || sessions.length === 0) return [];

  const sessionIds = sessions.map((s) => s.id);
  const { data: statuses, error: statusError } = await supabase
    .from("session_live_status")
    .select(
      "session_id, effective_status, active_cancel_reports, active_confirmed_reports"
    )
    .in("session_id", sessionIds);

  if (statusError) throw statusError;

  const statusById = new Map(
    (statuses ?? []).map((row) => [row.session_id, row])
  );

  return sessions.map((s) => {
    const live = statusById.get(s.id);
    return {
      ...s,
      effective_status: live?.effective_status ?? s.availability_status,
      active_cancel_reports: Number(live?.active_cancel_reports ?? 0),
      active_confirmed_reports: Number(live?.active_confirmed_reports ?? 0),
    };
  });
}

export async function upsertRinkAlert(
  supabase,
  {
    rink_id,
    session_types = ["stick_and_puck", "open_hockey"],
    notify_new_sessions = true,
    notify_cancellations = true,
  }
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Sign in to manage rink alerts.");

  const { data, error } = await supabase
    .from("user_rink_alerts")
    .upsert(
      {
        user_id: user.id,
        rink_id,
        session_types,
        notify_new_sessions,
        notify_cancellations,
      },
      { onConflict: "user_id,rink_id" }
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function removeRinkAlert(supabase, rinkId) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Sign in to manage rink alerts.");

  const { error } = await supabase
    .from("user_rink_alerts")
    .delete()
    .eq("user_id", user.id)
    .eq("rink_id", rinkId);

  if (error) throw error;
}

export async function submitSessionStatusReport(
  supabase,
  { rinkId, sessionId = null, statusCode, note = null, expiresAtIso = null }
) {
  const { data, error } = await supabase.rpc("submit_session_status_report", {
    p_rink_id: rinkId,
    p_session_id: sessionId,
    p_status_code: statusCode,
    p_note: note,
    p_expires_at: expiresAtIso,
  });

  if (error) throw error;
  return data;
}