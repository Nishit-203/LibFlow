import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Armchair, Bell, BookOpen, CalendarDays, CheckCircle2, Clock3, CreditCard,
  History, LayoutDashboard, LogOut, Play, Sparkles, Timer, User, Zap,
} from 'lucide-react';
import { api, errMsg } from './api.js';
import { connectSocket } from './socket.js';
import { useAuth } from './auth.jsx';
import { StudyOverlays } from './StudyMode.jsx';
import {
  DashboardShell, PageHead, StatCard, EmptyState, SeatMap, SeatLegend, TimerRing,
} from './components.jsx';
import { fmt, dt, timeOnly, daysLeft } from './utils.js';

// Demo mode is on in local development only. Production always uses the desk/real gateway flow.
const DEMO_PAYMENTS = import.meta.env.DEV && import.meta.env.VITE_DEMO_PAYMENTS !== 'false';

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'subscription', label: 'My Subscription', icon: CreditCard },
  { key: 'seats', label: 'Seat Selection', icon: Armchair },
  { key: 'session', label: 'Reading Session', icon: Timer },
  { key: 'books', label: 'Book Catalogue', icon: BookOpen },
  { key: 'history', label: 'Reading History', icon: History },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'profile', label: 'Profile', icon: User },
];

const TITLES = {
  overview: ['Overview', 'Your reading life at a glance'],
  subscription: ['My Subscription', 'Manage your membership and reading hours'],
  seats: ['Seat Selection', 'Choose your spot from the live floor plan'],
  session: ['Reading Session', 'Stay in the zone — the clock is on us'],
  books: ['Book Catalogue', 'Find something worth your time'],
  history: ['Reading History', 'Every session, every minute'],
  notifications: ['Notifications', 'Your activity timeline'],
  profile: ['Profile', 'Your account details'],
};

export default function Member() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [d, setD] = useState({ sub: null, plans: [], seats: [], session: null, notifs: [], history: [], access: [] });
  const [books, setBooks] = useState([]);
  const [q, setQ] = useState('');
  const [now, setNow] = useState(Date.now());
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(null);
  const [launch, setLaunch] = useState(false);
  const [focus, setFocus] = useState(false);
  const [launchSeat, setLaunchSeat] = useState('');
  const [payingId, setPayingId] = useState(null);

  const enterFocus = useCallback(() => { setLaunch(false); setFocus(true); }, []);
  const closeLaunch = useCallback(() => setLaunch(false), []);
  const closeFocus = useCallback(() => setFocus(false), []);

  const merge = (p) => setD((x) => ({ ...x, ...p }));

  const load = useCallback(async () => {
    try {
      const [sub, plans, seats, session, notifs, history, access] = await Promise.all([
        api.get('/user/subscription'), api.get('/subscriptions'), api.get('/seats'),
        api.get('/sessions/active'), api.get('/notifications'), api.get('/sessions/history'),
        api.get('/books/access/history'),
      ]);
      merge({ sub: sub.data, plans: plans.data, seats: seats.data, session: session.data, notifs: notifs.data, history: history.data, access: access.data });
      if (session.data) setOffset(session.data.serverNow - Date.now());
    } catch (e) { toast.error(errMsg(e)); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const s = connectSocket();
    s.on('notification', (n) => { toast(n.message, { icon: '🔔' }); setD((x) => ({ ...x, notifs: [n, ...x.notifs] })); });
    s.on('seat:update', () => api.get('/seats').then((r) => merge({ seats: r.data })).catch(() => {}));
    s.on('session:ended', () => { setFocus(false); setLaunch(false); load(); });
    s.on('subscription:activated', () => { toast.success('Your plan is now active!', { id: 'subscription-activated' }); load(); });
    return () => s.disconnect();
  }, [load]);
  useEffect(() => {
    // A session ended elsewhere (expiry or admin) must never leave a full-screen overlay behind.
    if (!d.session) { setFocus(false); setLaunch(false); }
  }, [d.session]);
  useEffect(() => {
    if (tab !== 'books') return;
    api.get('/books', { params: { q } }).then((r) => setBooks(r.data)).catch((e) => toast.error(errMsg(e)));
  }, [tab, q]);

  const act = async (fn, ok) => {
    try { await fn(); if (ok) toast.success(ok); await load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  // One click locally: create the pending payment, then immediately simulate
  // the gateway confirming it. Production never calls mock-pay.
  const activate = async (p) => {
    setPayingId(p._id);
    try {
      const { data: payment } = await api.post(`/subscriptions/${p._id}/checkout`);
      if (DEMO_PAYMENTS && payment.demo) {
        await api.post(`/payments/${payment._id}/mock-pay`);
        toast.success(`${p.packageName} activated — demo payment complete`, { id: 'subscription-activated' });
      } else {
        toast.success(`${p.packageName} request sent. Pay at the library desk to activate your plan.`);
      }
      await load();
    } catch (e) { toast.error(errMsg(e)); }
    finally { setPayingId(null); }
  };
  const start = async (seat) => {
    try {
      await api.post('/sessions/start', { seatId: seat._id });
      toast.success('Session started — settle in!');
      setSelected(null);
      setLaunchSeat(seat.seatNumber);
      await load();
      setFocus(false);
      setLaunch(true);
    } catch (e) { toast.error(errMsg(e)); }
  };
  const end = () => {
    if (!confirm('End your session now? Only the time used is counted.')) return;
    act(() => api.post('/sessions/end'), 'Session ended. Seat released.');
  };

  const session = d.session;
  const plan = d.sub?.subscriptionId;
  const remaining = session ? Math.max(0, new Date(session.expiresAt) - (now + offset)) : 0;
  const totalMs = session ? Math.max(1, new Date(session.expiresAt) - new Date(session.startTime)) : 1;
  const unread = d.notifs.filter((n) => !n.readStatus).length;
  const available = d.seats.filter((s) => s.status === 'available').length;

  const go = (key) => setTab(key);

  return (
    <>
    <DashboardShell
      items={TABS.map((t) => ({ ...t, label: t.key === 'notifications' && unread ? `${t.label} (${unread})` : t.label }))}
      active={tab}
      setActive={setTab}
      title={TITLES[tab][0]}
      subtitle={TITLES[tab][1]}
      actions={<span className="chip"><Sparkles size={13} /> Member portal</span>}
      search={{ value: q, onChange: setQ, placeholder: 'Search books by title, author or ISBN…', onSubmit: () => setTab('books') }}
    >
      <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>

        {/* OVERVIEW */}
        {tab === 'overview' && <>
          <PageHead title={`Good to see you, ${(user?.name || 'reader').split(' ')[0]}.`} subtitle="Here's what's happening with your reading today." />
          <div className="grid" style={{ marginBottom: 18 }}>
            <StatCard icon={Clock3} label="Remaining today" value={(d.sub?.remainingTodayHours ?? 0).toFixed(1)} suffix="hrs" />
            <StatCard icon={Zap} label="Used today" value={(d.sub?.usedTodayHours ?? 0).toFixed(1)} suffix="hrs" tone="amber" />
            <StatCard icon={CalendarDays} label="Plan validity" value={d.sub ? daysLeft(d.sub.expiryDate) : '–'} suffix={d.sub ? 'days' : ''} tone="blue" />
            <StatCard icon={Armchair} label="Seats available" value={available} tone="green" />
          </div>

          {session ? (
            <div className="card session-card">
              <div className="session-grid">
                <TimerRing remainingMs={remaining} totalMs={totalMs} warn={remaining < 300000} />
                <div className="session-meta">
                  <span className="badge green" style={{ justifySelf: 'start' }}><span className="dot online" /> Session active</span>
                  <div className="meta-row"><span>Seat</span><strong>{session.seatId?.seatNumber || '—'}</strong></div>
                  <div className="meta-row"><span>Started</span><strong>{timeOnly(session.startTime)}</strong></div>
                  <div className="meta-row"><span>Ends at</span><strong>{timeOnly(session.expiresAt)}</strong></div>
                  <div><div className="muted" style={{ fontSize: '.78rem', marginBottom: 7 }}>Session progress</div><div className="progress-line"><i style={{ width: `${Math.round((1 - remaining / totalMs) * 100)}%` }} /></div></div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button className="btn btn-primary" onClick={() => setFocus(true)}><Sparkles size={16} /> Focus mode</button>
                    <button className="btn" onClick={() => go('session')}><Timer size={16} /> Open timer</button>
                    <button className="btn danger" onClick={end}>End session</button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="card">
              <EmptyState
                icon={Timer}
                title="No active session"
                text={d.sub ? 'Your next great reading session is one seat away.' : 'Choose a plan first, then pick a seat to begin.'}
                action={<button className="btn btn-primary" onClick={() => go(d.sub ? 'seats' : 'subscription')}>{d.sub ? 'Choose a seat' : 'See plans'} <ArrowRightIcon /></button>}
              />
            </div>
          )}

          {!d.sub && <>
            <PageHead
              title="Pick your plan"
              subtitle={DEMO_PAYMENTS
                ? 'Demo payments are on — one click activates your plan instantly. No real money is charged.'
                : 'Choose the rhythm that fits your day.'}
            />
            <div className="grid">
              {d.plans.map((p) => <div className="card" key={p._id}>
                <h3>{p.packageName}</h3><div className="price-value" style={{ fontSize: '1.8rem' }}>₹{p.price}<small> / {p.durationDays}d</small></div>
                <p className="muted" style={{ fontSize: '.85rem' }}>{p.dailyHours}h per day · {p.totalHours ? `${p.totalHours}h total` : 'unlimited monthly'}</p>
                <button className="btn btn-primary btn-sm" disabled={payingId === p._id} onClick={() => activate(p)}>
                  <Zap size={14} /> {payingId === p._id ? 'Activating…' : DEMO_PAYMENTS ? 'Pay & activate (demo)' : 'Request plan'}
                </button>
              </div>)}
            </div>
          </>}

          <PageHead title="Quick actions" />
          <div className="quick-actions">
            <button className="action-tile" onClick={() => go('seats')}><Armchair /><span><strong>Find a seat</strong><small>{available} available now</small></span></button>
            <button className="action-tile" onClick={() => go('books')}><BookOpen /><span><strong>Browse books</strong><small>Search the catalogue</small></span></button>
            <button className="action-tile" onClick={() => go('history')}><History /><span><strong>Reading history</strong><small>{d.history.length} sessions</small></span></button>
            <button className="action-tile" onClick={() => go('notifications')}><Bell /><span><strong>Notifications</strong><small>{unread} unread</small></span></button>
          </div>
        </>}

        {/* SUBSCRIPTION */}
        {tab === 'subscription' && <>
          <PageHead title="Your membership" subtitle="Usage and available packages." />
          {d.sub ? (
            <div className="card">
              <div className="card-head"><div><span className="badge green">Active plan</span><h3 style={{ marginTop: 10 }}>{plan?.packageName}</h3></div><div className="price-value" style={{ fontSize: '2rem', margin: 0 }}>₹{plan?.price}</div></div>
              <p className="muted">Valid until <strong>{dt(d.sub.expiryDate)}</strong> · {daysLeft(d.sub.expiryDate)} days remaining</p>
              <div className="sub-progress"><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.82rem' }}><span className="muted">Today's usage</span><strong>{(d.sub.usedTodayHours ?? 0).toFixed(2)}h / {plan?.dailyHours}h</strong></div><div className="progress-line"><i style={{ width: `${Math.min(100, ((d.sub.usedTodayHours || 0) / (plan?.dailyHours || 1)) * 100)}%` }} /></div></div>
              {plan?.totalHours && <div className="sub-progress"><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.82rem' }}><span className="muted">Total usage</span><strong>{(d.sub.usedHours ?? 0).toFixed(2)}h / {plan.totalHours}h</strong></div><div className="progress-line"><i style={{ width: `${Math.min(100, ((d.sub.usedHours || 0) / plan.totalHours) * 100)}%` }} /></div></div>}
            </div>
          ) : <div className="card"><EmptyState
            icon={CreditCard}
            title="No active plan"
            text={DEMO_PAYMENTS
              ? 'Use “Pay & activate (demo)” on any package below — it confirms instantly and starts your reading hours.'
              : 'Request one of the packages below, then pay at the library desk to start reserving seats.'}
            action={<button className="btn btn-sm" onClick={load}>Check status</button>}
          /></div>}
          <PageHead
            title="Available packages"
            subtitle={DEMO_PAYMENTS ? 'Demo checkout is enabled — no real payment is taken.' : 'Pick a new plan to replace your current one.'}
          />
          <div className="grid">
            {d.plans.map((p) => <div className="card" key={p._id}>
              <h3>{p.packageName}</h3><div className="price-value" style={{ fontSize: '1.9rem' }}>₹{p.price}<small> / {p.durationDays}d</small></div>
              <p className="muted" style={{ fontSize: '.85rem' }}>{p.dailyHours}h daily · {p.totalHours ? `${p.totalHours}h total` : 'unlimited monthly'}</p>
              <button className="btn btn-primary btn-sm" disabled={payingId === p._id} onClick={() => activate(p)}>
                {payingId === p._id ? 'Activating…' : DEMO_PAYMENTS ? 'Pay & activate (demo)' : d.sub ? 'Request switch' : 'Request plan'} <Zap size={14} />
              </button>
            </div>)}
          </div>
        </>}

        {/* SEATS */}
        {tab === 'seats' && <>
          <SeatLegend />
          {session && <div className="card" style={{ borderColor: '#9BA8AB' }}><p style={{ margin: 0 }}><strong>You're already reading at seat {session.seatId?.seatNumber}.</strong> End your session before choosing another seat.</p></div>}
          <div className="grid-2">
            <div><SeatMap seats={d.seats} selectedId={selected?._id} onSelect={setSelected} disabled={!!session} /></div>
            <div className="card seat-detail">
              {selected ? <>
                <span className="badge" style={{ justifySelf: 'start' }}>{selected.status}</span>
                <h3 style={{ marginTop: 12 }}>Seat {selected.seatNumber}</h3>
                <div className="meta-row"><span>Location</span><strong>{selected.location || 'Library'}</strong></div>
                <div className="meta-row"><span>Status</span><strong style={{ textTransform: 'capitalize' }}>{selected.status}</strong></div>
                <div className="meta-row"><span>Your plan</span><strong>{plan?.dailyHours ?? '–'}h / day</strong></div>
                <button className="btn btn-primary" style={{ width: '100%', marginTop: 18 }} onClick={() => start(selected)} disabled={!!session || !d.sub}><Play size={16} /> Start session</button>
                {!d.sub && <p className="muted" style={{ fontSize: '.78rem', marginTop: 10, textAlign: 'center' }}>Choose a plan first.</p>}
              </> : <EmptyState icon={Armchair} title="Select a seat" text="Tap an available seat on the map to see its details and start a session." />}
            </div>
          </div>
        </>}

        {/* SESSION */}
        {tab === 'session' && <div className="card session-card">
          {session ? <div className="session-grid">
            <TimerRing remainingMs={remaining} totalMs={totalMs} warn={remaining < 300000} />
            <div className="session-meta">
              <span className="badge green" style={{ justifySelf: 'start' }}><span className="dot online" /> Reading now</span>
              <div className="meta-row"><span>Seat</span><strong>{session.seatId?.seatNumber || '—'}</strong></div>
              <div className="meta-row"><span>Started</span><strong>{dt(session.startTime)}</strong></div>
              <div className="meta-row"><span>Ends</span><strong>{dt(session.expiresAt)}</strong></div>
              <div className="meta-row"><span>Time left today</span><strong>{(d.sub?.remainingTodayHours ?? 0).toFixed(2)}h</strong></div>
              <div><div className="muted" style={{ fontSize: '.78rem', marginBottom: 7 }}>Session progress</div><div className="progress-line"><i style={{ width: `${Math.round((1 - remaining / totalMs) * 100)}%` }} /></div></div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn btn-primary" onClick={() => setFocus(true)}><Sparkles size={16} /> Enter focus mode</button>
                <button className="btn danger" onClick={end}>End session</button>
              </div>
              <p className="muted" style={{ fontSize: '.76rem', margin: 0 }}>The timer is controlled by the server and keeps running even if you refresh.</p>
            </div>
          </div> : <EmptyState icon={Timer} title="No session running" text="Choose an available seat to start your reading timer." action={<button className="btn btn-primary" onClick={() => go('seats')}>Go to seat selection <ArrowRightIcon /></button>} />}
        </div>}

        {/* BOOKS */}
        {tab === 'books' && <>
          <div className="filter-row"><input placeholder="Search title, author or category…" value={q} onChange={(e) => setQ(e.target.value)} /><span className="muted" style={{ fontSize: '.82rem' }}>{books.length} result{books.length === 1 ? '' : 's'}</span></div>
          <div className="books-grid">
            {books.map((b) => <div className="book-card" key={b._id}>
              <div className="book-spine" />
              <h3>{b.title}</h3>
              <p className="muted">{b.author || 'Unknown author'}</p>
              <span className="chip" style={{ justifySelf: 'start' }}>{b.category || 'General'}</span>
              <button className="btn btn-sm" onClick={() => act(() => api.post(`/books/${b._id}/access`), 'Access recorded')}><CheckCircle2 size={14} /> I'm reading this</button>
            </div>)}
          </div>
          {!books.length && <div className="card"><EmptyState icon={BookOpen} title="No books found" text="Try a different search term." /></div>}
        </>}

        {/* HISTORY */}
        {tab === 'history' && <>
          <PageHead title="Reading sessions" subtitle={`${d.history.length} recorded sessions`} />
          <div className="table-wrap"><table><thead><tr><th>Date</th><th>Seat</th><th>Duration</th><th>Status</th></tr></thead><tbody>
            {d.history.map((h) => <tr key={h._id}><td>{dt(h.startTime)}</td><td>{h.seatId?.seatNumber || '—'}</td><td>{h.status === 'active' ? <span className="badge amber">In progress</span> : fmt(h.durationMs)}</td><td><span className={`status-badge ${h.status}`}>{h.status}</span></td></tr>)}
          </tbody></table></div>
          {!d.history.length && <div className="card"><EmptyState icon={History} title="No sessions yet" text="Start one from the Seats tab." /></div>}
          <PageHead title="Book access" subtitle="Books you've marked as reading" />
          <div className="table-wrap"><table><thead><tr><th>Book</th><th>When</th></tr></thead><tbody>
            {d.access.map((a) => <tr key={a._id}><td>{a.bookId?.title || 'Removed book'}</td><td>{dt(a.accessedAt)}</td></tr>)}
          </tbody></table></div>
          {!d.access.length && <div className="card"><EmptyState icon={BookOpen} title="No book activity yet" text="Mark a book from the catalogue to see it here." /></div>}
        </>}

        {/* NOTIFICATIONS */}
        {tab === 'notifications' && <>
          <PageHead title={`${unread} unread`} subtitle="Reminders and session activity" action={<button className="btn btn-sm" onClick={() => act(() => api.patch('/notifications/read'), 'All marked as read')}><CheckCircle2 size={14} /> Mark all as read</button>} />
          {d.notifs.length ? <div className="timeline">
            {d.notifs.map((n) => <div className={`timeline-item ${n.readStatus ? '' : 'unread'}`} key={n._id}>
              <div className="timeline-dot"><Bell size={15} /></div>
              <div className="timeline-body"><p>{n.message}</p><small>{dt(n.createdAt)} · {n.type}</small></div>
            </div>)}
          </div> : <div className="card"><EmptyState icon={Bell} title="All quiet" text="Notifications will appear here." /></div>}
        </>}

        {/* PROFILE */}
        {tab === 'profile' && <div className="card" style={{ maxWidth: 620 }}>
          <div className="side-user" style={{ padding: 0, marginBottom: 20 }}><div className="avatar" style={{ width: 56, height: 56, fontSize: '1.4rem' }}>{(user?.name || 'U').charAt(0).toUpperCase()}</div><div className="side-user-meta"><strong style={{ fontSize: '1.1rem' }}>{user?.name}</strong><small>{user?.email}</small></div></div>
          <div className="meta-row"><span>Account ID</span><strong>{user?.id?.slice(-8) || '—'}</strong></div>
          <div className="meta-row"><span>Role</span><strong style={{ textTransform: 'capitalize' }}>{user?.role}</strong></div>
          <div className="meta-row"><span>Member since</span><strong>{dt(d.history.length ? d.history[d.history.length - 1].startTime : Date.now())}</strong></div>
        </div>}

      </motion.div>
    </DashboardShell>

    <StudyOverlays
      launch={launch}
      focus={focus}
      session={session}
      seatNumber={launchSeat || session?.seatId?.seatNumber}
      remainingMs={remaining}
      totalMs={totalMs}
      onEnter={enterFocus}
      onCloseLaunch={closeLaunch}
      onCloseFocus={closeFocus}
      onEnd={end}
    />
    </>
  );
}

function ArrowRightIcon() { return <span style={{ fontSize: '1.1rem' }}>→</span>; }
