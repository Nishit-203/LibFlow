import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  BarChart3, BookOpen, CalendarDays, CheckCircle2, CircleSlash, LayoutDashboard,
  Plus, Search, ShieldCheck, Sparkles, Trash2, Users, Armchair, Activity,
  CreditCard, ScrollText,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell,
} from 'recharts';
import { api, errMsg } from './api.js';
import { connectSocket } from './socket.js';
import { DashboardShell, PageHead, StatCard, EmptyState } from './components.jsx';
import { dt } from './utils.js';

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'sessions', label: 'Active Sessions', icon: Activity },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'seats', label: 'Seat Management', icon: Armchair },
  { key: 'plans', label: 'Subscription Plans', icon: CalendarDays },
  { key: 'books', label: 'Books', icon: BookOpen },
  { key: 'audit', label: 'Audit Log', icon: ScrollText },
];

const TITLES = {
  overview: ['Overview', 'Your library at a glance'],
  sessions: ['Active Sessions', 'Monitor and manage reading in progress'],
  payments: ['Payments', 'Verify requests before activating a plan'],
  seats: ['Seat Management', 'Add, release, and maintain seats'],
  plans: ['Subscription Plans', 'Configure membership packages'],
  books: ['Books', 'Maintain the reading catalogue'],
  audit: ['Audit Log', 'Every privileged change, recorded'],
};

const COLORS = ['#D99B26', '#9BA8AB', '#2E8B57', '#4A5C6A', '#C94A4A', '#D99B26'];

export default function Admin() {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState({});
  const [sessions, setSessions] = useState([]);
  const [payments, setPayments] = useState([]);
  const [audit, setAudit] = useState([]);
  const [seats, setSeats] = useState([]);
  const [plans, setPlans] = useState([]);
  const [books, setBooks] = useState([]);
  const [seatQ, setSeatQ] = useState('');
  const [bookQ, setBookQ] = useState('');
  const [globalQ, setGlobalQ] = useState('');
  const [seatF, setSeatF] = useState({ seatNumber: '', location: '' });
  const [planF, setPlanF] = useState({ packageName: '', price: '', dailyHours: '', durationDays: 30, description: '', totalHours: '' });
  const [bookF, setBookF] = useState({ title: '', author: '', category: '' });

  const seatQuery = `${seatQ} ${globalQ}`.trim().toLowerCase();
  const bookQuery = `${bookQ} ${globalQ}`.trim().toLowerCase();

  const load = useCallback(async () => {
    try {
      const [a, b, c, d, e, f, g] = await Promise.all([
        api.get('/admin/stats'), api.get('/admin/sessions'), api.get('/seats'),
        api.get('/subscriptions'), api.get('/books'), api.get('/admin/payments'), api.get('/admin/audit'),
      ]);
      setStats(a.data); setSessions(b.data); setSeats(c.data); setPlans(d.data);
      setBooks(e.data); setPayments(f.data); setAudit(g.data);
    } catch (err) { toast.error(errMsg(err)); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const s = connectSocket();
    s.on('seat:update', load);
    s.on('session:ended', load);
    s.on('payment:created', load);
    return () => s.disconnect();
  }, [load]);

  const act = async (fn, ok) => {
    try { await fn(); if (ok) toast.success(ok); await load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const field = (st, set, k, ph, type = 'text') => (
    <input type={type} placeholder={ph} value={st[k]} onChange={(e) => set({ ...st, [k]: e.target.value })} required={k !== 'description' && k !== 'totalHours'} />
  );

  const chartData = [
    { name: 'Members', value: stats.members || 0 },
    { name: 'Active plans', value: stats.activeSubs || 0 },
    { name: 'Reading now', value: stats.activeSessions || 0 },
    { name: 'Seats taken', value: stats.occupied || 0 },
    { name: 'Seats free', value: stats.available || 0 },
    { name: 'Payments', value: stats.pendingPayments || 0 },
  ];

  return (
    <DashboardShell
      items={TABS}
      active={tab}
      setActive={setTab}
      title={TITLES[tab][0]}
      subtitle={TITLES[tab][1]}
      actions={<span className="chip"><ShieldCheck size={13} /> Admin portal</span>}
      search={{ value: globalQ, onChange: setGlobalQ, placeholder: 'Search by title, author, member, or seat…' }}
    >
      <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>

        {/* OVERVIEW */}
        {tab === 'overview' && <>
          <div className="grid" style={{ marginBottom: 18 }}>
            <StatCard icon={Users} label="Total members" value={stats.members ?? '—'} />
            <StatCard icon={Sparkles} label="Active subscriptions" value={stats.activeSubs ?? '—'} tone="blue" />
            <StatCard icon={Activity} label="Active sessions" value={stats.activeSessions ?? '—'} tone="green" />
            <StatCard icon={CreditCard} label="Pending payments" value={stats.pendingPayments ?? '—'} tone="amber" />
            <StatCard icon={Armchair} label="Occupied seats" value={stats.occupied ?? '—'} tone="amber" />
            <StatCard icon={CheckCircle2} label="Available seats" value={stats.available ?? '—'} tone="green" />
          </div>
          <div className="grid-2">
            <div className="card">
              <div className="card-head"><div className="card-title">Library activity</div><span className="muted" style={{ fontSize: '.78rem' }}>Live from MongoDB</span></div>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="rgba(155,168,171,.24)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#9BA8AB' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#71838F' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'rgba(204,208,207,.08)' }} contentStyle={{ background: '#11212D', color: '#CCD0CF', borderRadius: 8, border: '1px solid #253745', boxShadow: '0 10px 26px rgba(0,0,0,.38)', fontSize: 12 }} />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={52}>
                      {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="card">
              <div className="card-head"><div className="card-title">Seat overview</div><Armchair size={18} color="#D99B26" /></div>
              <div className="meta-row"><span>Occupied</span><strong>{stats.occupied ?? '—'}</strong></div>
              <div className="meta-row"><span>Available</span><strong>{stats.available ?? '—'}</strong></div>
              <div className="meta-row"><span>In maintenance</span><strong>{Math.max(0, seats.filter((s) => s.status === 'maintenance').length)}</strong></div>
              <div className="meta-row"><span>Total seats</span><strong>{seats.length}</strong></div>
              <div style={{ marginTop: 18 }}><div className="progress-line"><i style={{ width: `${seats.length ? ((stats.occupied || 0) / seats.length) * 100 : 0}%` }} /></div><p className="muted" style={{ fontSize: '.78rem', marginTop: 8 }}>Current occupancy</p></div>
            </div>
          </div>
          <PageHead title="Reading right now" subtitle="Active sessions across the library" action={<button className="btn btn-sm" onClick={() => setTab('sessions')}>View all</button>} />
          <div className="table-wrap"><table><thead><tr><th>Member</th><th>Seat</th><th>Started</th><th>Ends</th><th /></tr></thead><tbody>
            {sessions.map((s) => <tr key={s._id}><td>{s.userId?.name || '—'}</td><td>{s.seatId?.seatNumber || '—'}</td><td>{dt(s.startTime)}</td><td>{dt(s.expiresAt)}</td>
              <td><button className="btn danger btn-sm" onClick={() => confirm('End this session and release the seat?') && act(() => api.post(`/admin/sessions/${s._id}/terminate`), 'Session ended')}>Terminate</button></td></tr>)}
          </tbody></table></div>
          {!sessions.length && <div className="card"><EmptyState icon={Activity} title="No active sessions" text="When a member starts reading, it will appear here." /></div>}
        </>}

        {/* SESSIONS */}
        {tab === 'sessions' && <>
          <PageHead title={`${sessions.length} active session${sessions.length === 1 ? '' : 's'}`} subtitle="Ending a session immediately releases its seat." />
          {sessions.length ? <div className="table-wrap"><table><thead><tr><th>Member</th><th>Email</th><th>Seat</th><th>Started</th><th>Ends</th><th /></tr></thead><tbody>
            {sessions.map((s) => <tr key={s._id}><td>{s.userId?.name || '—'}</td><td>{s.userId?.email || '—'}</td><td>{s.seatId?.seatNumber || '—'}</td><td>{dt(s.startTime)}</td><td>{dt(s.expiresAt)}</td>
              <td><button className="btn danger btn-sm" onClick={() => confirm('End this session and release the seat?') && act(() => api.post(`/admin/sessions/${s._id}/terminate`), 'Session ended')}><CircleSlash size={14} /> End</button></td></tr>)}
          </tbody></table></div> : <div className="card"><EmptyState icon={Activity} title="Library is quiet" text="No one is reading right now." /></div>}
        </>}

        {/* PAYMENTS */}
        {tab === 'payments' && <>
          <PageHead title={`${payments.length} pending payment${payments.length === 1 ? '' : 's'}`} subtitle="Approve only after the payment has been received at the library desk." />
          {payments.length ? <div className="table-wrap"><table><thead><tr><th>Member</th><th>Plan</th><th>Amount</th><th>Requested</th><th /></tr></thead><tbody>
            {payments.map((p) => <tr key={p._id}>
              <td>{p.userId?.name || '—'}<br /><small className="muted">{p.userId?.email}</small></td>
              <td>{p.subscriptionId?.packageName || '—'}</td>
              <td>₹{p.amount}</td>
              <td>{dt(p.createdAt)}</td>
              <td><div className="acts">
                <button className="btn btn-primary btn-sm" onClick={() => confirm(`Approve payment for ${p.userId?.name || 'this member'}?`) && act(() => api.post(`/admin/payments/${p._id}/approve`), 'Plan activated')}><CheckCircle2 size={14} /> Approve</button>
                <button className="btn danger btn-sm" onClick={() => confirm('Reject this payment request?') && act(() => api.post(`/admin/payments/${p._id}/reject`), 'Request rejected')}>Reject</button>
              </div></td>
            </tr>)}
          </tbody></table></div> : <div className="card"><EmptyState icon={CreditCard} title="Nothing pending" text="New payment requests will appear here instantly." /></div>}
        </>}

        {/* SEATS */}
        {tab === 'seats' && <>
          <div className="card">
            <div className="card-title" style={{ marginBottom: 14 }}>Add a new seat</div>
            <form className="form-row" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/seats', seatF), 'Seat added').then(() => setSeatF({ seatNumber: '', location: '' })); }}>
              {field(seatF, setSeatF, 'seatNumber', 'Seat number (e.g. E1)')}
              {field(seatF, setSeatF, 'location', 'Location (e.g. Window row)')}
              <button className="btn btn-primary"><Plus size={16} /> Add seat</button>
            </form>
          </div>
          <div className="toolbar">
            <div className="filter-row" style={{ margin: 0 }}><div className="input-wrap"><Search size={16} /><input placeholder="Search seats…" value={seatQ} onChange={(e) => setSeatQ(e.target.value)} /></div></div>
            <span className="muted" style={{ fontSize: '.82rem' }}>{seats.length} seats total</span>
          </div>
          <div className="table-wrap"><table><thead><tr><th>Seat</th><th>Location</th><th>Status</th><th /></tr></thead><tbody>
            {seats.filter((s) => `${s.seatNumber} ${s.location || '—'}`.toLowerCase().includes(seatQuery)).map((s) => <tr key={s._id}>
              <td><strong>{s.seatNumber}</strong></td><td>{s.location || '—'}</td>
              <td><span className={`status-badge ${s.status === 'available' ? 'active' : s.status}`}>{s.status}</span></td>
              <td><div className="acts">
                {s.status !== 'occupied' && <>
                  <button className="btn btn-sm" onClick={() => act(() => api.patch(`/seats/${s._id}`, { status: s.status === 'maintenance' ? 'available' : 'maintenance' }))}>{s.status === 'maintenance' ? 'Reopen' : 'Maintenance'}</button>
                  <button className="btn danger btn-sm" onClick={() => confirm(`Remove seat ${s.seatNumber}?`) && act(() => api.delete(`/seats/${s._id}`), 'Seat removed')}><Trash2 size={14} /></button>
                </>}
                {s.status === 'occupied' && <span className="muted" style={{ fontSize: '.78rem' }}>In use — cannot change</span>}
              </div></td>
            </tr>)}
          </tbody></table></div>
        </>}

        {/* PLANS */}
        {tab === 'plans' && <>
          <div className="card">
            <div className="card-title" style={{ marginBottom: 14 }}>Create a package</div>
            <form className="form-row" onSubmit={(e) => {
              e.preventDefault();
              const body = { ...planF, price: +planF.price, dailyHours: +planF.dailyHours, durationDays: +planF.durationDays };
              if (planF.totalHours) body.totalHours = +planF.totalHours; else delete body.totalHours;
              if (!planF.description) delete body.description;
              act(() => api.post('/subscriptions', body), 'Plan created').then(() => setPlanF({ packageName: '', price: '', dailyHours: '', durationDays: 30, description: '', totalHours: '' }));
            }}>
              {field(planF, setPlanF, 'packageName', 'Plan name')}
              {field(planF, setPlanF, 'price', 'Price (₹)', 'number')}
              {field(planF, setPlanF, 'dailyHours', 'Hours per day', 'number')}
              {field(planF, setPlanF, 'durationDays', 'Days valid', 'number')}
              {field(planF, setPlanF, 'totalHours', 'Total hours (optional)', 'number')}
              {field(planF, setPlanF, 'description', 'Description (optional)')}
              <button className="btn btn-primary"><Plus size={16} /> Create plan</button>
            </form>
          </div>
          <div className="grid">
            {plans.map((p) => <div className="card" key={p._id}>
              <div className="card-head"><h3>{p.packageName}</h3><span className={`badge ${p.active ? 'green' : 'red'}`}>{p.active ? 'Active' : 'Hidden'}</span></div>
              <div className="price-value" style={{ fontSize: '1.9rem' }}>₹{p.price}<small> / {p.durationDays}d</small></div>
              <p className="muted" style={{ fontSize: '.85rem' }}>{p.description || `${p.dailyHours}h per day`}</p>
              <p className="muted" style={{ fontSize: '.8rem' }}>{p.dailyHours}h daily · {p.totalHours ? `${p.totalHours}h total` : 'unlimited monthly'}</p>
              <button className="btn btn-sm" onClick={() => act(() => api.put(`/subscriptions/${p._id}`, { active: !p.active }), p.active ? 'Plan hidden' : 'Plan visible')}>{p.active ? 'Hide plan' : 'Show plan'}</button>
            </div>)}
          </div>
        </>}

        {/* BOOKS */}
        {tab === 'books' && <>
          <div className="card">
            <div className="card-title" style={{ marginBottom: 14 }}>Add a book</div>
            <form className="form-row" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/books', bookF), 'Book added').then(() => setBookF({ title: '', author: '', category: '' })); }}>
              {field(bookF, setBookF, 'title', 'Title')}
              {field(bookF, setBookF, 'author', 'Author')}
              {field(bookF, setBookF, 'category', 'Category')}
              <button className="btn btn-primary"><Plus size={16} /> Add book</button>
            </form>
          </div>
          <div className="toolbar">
            <div className="filter-row" style={{ margin: 0 }}><div className="input-wrap"><Search size={16} /><input placeholder="Search books…" value={bookQ} onChange={(e) => setBookQ(e.target.value)} /></div></div>
            <span className="muted" style={{ fontSize: '.82rem' }}>{books.length} books</span>
          </div>
          <div className="table-wrap"><table><thead><tr><th>Title</th><th>Author</th><th>Category</th><th>Availability</th><th /></tr></thead><tbody>
            {books.filter((b) => `${b.title} ${b.author || '—'} ${b.category || '—'}`.toLowerCase().includes(bookQuery)).map((b) => <tr key={b._id}>
              <td><strong>{b.title}</strong></td><td>{b.author || '—'}</td><td>{b.category || '—'}</td>
              <td><span className={`badge ${b.availability ? 'green' : 'red'}`}>{b.availability ? 'Available' : 'Unavailable'}</span></td>
              <td><button className="btn danger btn-sm" onClick={() => confirm(`Delete "${b.title}"?`) && act(() => api.delete(`/books/${b._id}`), 'Book deleted')}><Trash2 size={14} /></button></td>
            </tr>)}
          </tbody></table></div>
          {!books.length && <div className="card"><EmptyState icon={BookOpen} title="No books yet" text="Add your first book above." /></div>}
        </>}

        {/* AUDIT */}
        {tab === 'audit' && <>
          <PageHead title="Admin activity" subtitle="Every privileged change is recorded for accountability." />
          {audit.length ? <div className="table-wrap"><table><thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Record</th><th>Details</th></tr></thead><tbody>
            {audit.map((a) => <tr key={a._id}>
              <td>{dt(a.createdAt)}</td>
              <td>{a.actorId?.name || '—'}</td>
              <td><span className="chip">{a.action}</span></td>
              <td>{a.targetType} {a.targetId ? `…${String(a.targetId).slice(-6)}` : ''}</td>
              <td className="muted" style={{ fontSize: '.78rem' }}>{a.meta && Object.keys(a.meta).length ? JSON.stringify(a.meta).slice(0, 120) : '—'}</td>
            </tr>)}
          </tbody></table></div> : <div className="card"><EmptyState icon={ScrollText} title="No changes yet" text="Admin actions will be logged here." /></div>}
        </>}

      </motion.div>
    </DashboardShell>
  );
}
