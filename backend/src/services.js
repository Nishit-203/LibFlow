import { Session, Seat, UserSubscription, Notification } from './models.js';

let io = null;
export const setIO = (i) => { io = i; };
export const getIO = () => io;

export async function notify(userId, message, type) {
  const n = await Notification.create({ userId, message, type });
  io?.to(`user:${userId}`).emit('notification', n);
  return n;
}

// Daily limits use the library's timezone (LIBRARY_TZ), not whatever timezone
// the hosting machine happens to be in. Defaults to the machine's timezone.
const LIBRARY_TZ = process.env.LIBRARY_TZ || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

function startOfDay() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: LIBRARY_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(now);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const y = get('year'), m = get('month') - 1, d = get('day');
  const asUTC = Date.UTC(y, m, d, get('hour') % 24, get('minute'), get('second'));
  const offset = asUTC - Math.floor(now.getTime() / 1000) * 1000;
  return new Date(Date.UTC(y, m, d) - offset);
}

// Time already used today, including any session that is still running
export async function usedTodayMs(userId) {
  const list = await Session.find({ userId, startTime: { $gte: startOfDay() } });
  const now = Date.now();
  return list.reduce((sum, s) => sum + (s.status === 'active' ? Math.min(now, s.expiresAt) - s.startTime : s.durationMs), 0);
}

// Single place where a session is closed: used by manual end, admin end and the expiry sweeper
export async function finishSession(sessionId, status) {
  const now = new Date();
  const s = await Session.findOneAndUpdate({ _id: sessionId, status: 'active' }, { status, endTime: now }, { returnDocument: 'after' });
  if (!s) return null; // already closed by someone else
  const durationMs = Math.max(0, Math.min(now, s.expiresAt) - s.startTime);
  s.durationMs = durationMs; await s.save();
  await UserSubscription.updateOne({ _id: s.userSubscriptionId }, { $inc: { usedHours: durationMs / 3600000 } });
  await Seat.updateOne({ _id: s.seatId }, { status: 'available', currentUserId: null, currentSessionId: null });
  io?.emit('seat:update', { seatId: s.seatId, status: 'available' });
  io?.to(`user:${s.userId}`).emit('session:ended', { sessionId: s._id, status });
  const msg = status === 'expired' ? 'Your reading time is complete. Your seat has been released.'
    : status === 'terminated' ? 'An admin ended your session. Your seat has been released.' : 'Session ended. Your seat has been released.';
  await notify(s.userId, msg, 'session_end');
  return s;
}

// Runs every 15 s: sends 15/5-minute warnings and closes expired sessions (server-authoritative timer)
export function startSweeper() {
  setInterval(async () => {
    try {
      const now = Date.now();
      for (const s of await Session.find({ status: 'active' })) {
        const left = s.expiresAt - now;
        if (left <= 0) { await finishSession(s._id, 'expired'); continue; }
        if (left <= 5 * 60000 && !s.warned5) { s.warned5 = true; await s.save(); await notify(s.userId, '5 minutes of reading time left.', 'warning'); }
        else if (left <= 15 * 60000 && !s.warned15) { s.warned15 = true; await s.save(); await notify(s.userId, '15 minutes of reading time left.', 'warning'); }
      }
      await UserSubscription.updateMany({ status: 'active', expiryDate: { $lte: new Date() } }, { status: 'expired' });
    } catch (e) { console.error('sweeper:', e.message); }
  }, 15000);
}
