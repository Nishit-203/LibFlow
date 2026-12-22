import { motion } from 'framer-motion';
import { useAuth } from './auth.jsx';
import { useNavigate } from 'react-router-dom';
import { LogOut, ChevronRight, Sparkles, Search, ScanLine } from 'lucide-react';
import { fmt } from './utils.js';

/* ---------- Brand ---------- */
export function Logo({ light = false }) {
  return (
    <div className={`logo ${light ? 'logo-light' : ''}`}>
      LIBFLOW<span>.</span>
    </div>
  );
}

/* ---------- Signature chrome clock ---------- */
export function ClockVisual({ size = 400, float = true }) {
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180;
    return {
      x1: 200 + Math.sin(a) * 112,
      y1: 200 - Math.cos(a) * 112,
      x2: 200 + Math.sin(a) * 122,
      y2: 200 - Math.cos(a) * 122,
    };
  });

  return (
    <div className={`clock-visual ${float ? 'float' : ''}`} style={{ width: size, maxWidth: '100%' }}>
      <div className="clock-halo" />
      <div className="clock-ring ring-one" />
      <div className="clock-ring ring-two" />
      <svg viewBox="0 0 400 400" className="clock-svg" role="img" aria-label="LibFlow chrome clock">
        <defs>
          <linearGradient id="lf-chrome" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="18%" stopColor="#9ba8ab" />
            <stop offset="36%" stopColor="#ffffff" />
            <stop offset="54%" stopColor="#6e808c" />
            <stop offset="72%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#9ba8ab" />
          </linearGradient>
          <radialGradient id="lf-face" cx="34%" cy="24%" r="80%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="70%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#ccd0cf" />
          </radialGradient>
          <filter id="lf-shadow" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="18" stdDeviation="16" floodColor="#06141B" floodOpacity="0.28" />
          </filter>
        </defs>
        <circle cx="200" cy="200" r="146" fill="url(#lf-chrome)" filter="url(#lf-shadow)" />
        <circle cx="200" cy="200" r="132" fill="url(#lf-face)" />
        <circle cx="200" cy="200" r="132" fill="none" stroke="#9BA8AB" strokeWidth="1.5" />
        {ticks.map((t, i) => (
          <line key={i} {...t} stroke={i % 3 === 0 ? '#D99B26' : '#9BA8AB'} strokeWidth={i % 3 === 0 ? 6 : 3} strokeLinecap="round" />
        ))}
        <g transform="translate(200 200)">
          <line x1="0" y1="12" x2="0" y2="-68" stroke="#06141B" strokeWidth="11" strokeLinecap="round" transform="rotate(52)" />
          <line x1="0" y1="16" x2="0" y2="-98" stroke="#06141B" strokeWidth="6" strokeLinecap="round" transform="rotate(308)" />
        </g>
        <circle cx="200" cy="200" r="11" fill="#D99B26" />
        <circle cx="200" cy="200" r="4" fill="#ffffff" />
      </svg>
      <div className="floating-seat" aria-hidden="true">
        <svg viewBox="0 0 120 110">
          <defs>
            <linearGradient id="lf-seat" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#CCD0CF" />
            </linearGradient>
          </defs>
          <rect x="24" y="8" width="72" height="52" rx="16" fill="url(#lf-seat)" stroke="#9BA8AB" strokeWidth="2" />
          <rect x="16" y="50" width="88" height="30" rx="14" fill="url(#lf-seat)" stroke="#9BA8AB" strokeWidth="2" />
          <rect x="24" y="78" width="9" height="24" rx="4" fill="#06141B" />
          <rect x="87" y="78" width="9" height="24" rx="4" fill="#06141B" />
        </svg>
      </div>
      <div className="float-pill pill-one"><span className="dot online" /> Seat A-04 available</div>
      <div className="float-pill pill-two"><Sparkles size={14} /> Focus mode on</div>
    </div>
  );
}

/* ---------- Motion helpers ---------- */
export function Reveal({ children, delay = 0, y = 24, className = '' }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, center = false }) {
  return (
    <div className={`section-heading ${center ? 'center' : ''}`}>
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2>{title}</h2>
      {subtitle && <p>{subtitle}</p>}
    </div>
  );
}

/* ---------- Dashboard shell ---------- */
export function DashboardShell({ items, active, setActive, title, subtitle, actions, search, children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="dash">
      <aside className="sidebar">
        <div className="sidebar-brand"><Logo /><span className="brand-tag">workspace</span></div>
        <div className="sidebar-label">Menu</div>
        <nav className="side-nav">
          {items.map(({ key, label, icon: Icon }) => (
            <button key={key} className={`nav-item ${active === key ? 'active' : ''}`} onClick={() => setActive(key)}>
              {Icon && <Icon size={18} strokeWidth={1.9} />}
              <span>{label}</span>
              {active === key && <ChevronRight size={15} className="nav-chevron" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="side-user">
            <div className="avatar">{(user?.name || 'U').charAt(0).toUpperCase()}</div>
            <div className="side-user-meta"><strong>{user?.name || 'Member'}</strong><small>{user?.role || 'member'}</small></div>
          </div>
          <button className="logout" onClick={() => { logout(); nav('/'); }}><LogOut size={17} /> Log out</button>
        </div>
      </aside>

      <div className="dash-main">
        <header className="topbar">
          <div>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {search && (
            <>
              <div className="topbar-search">
                <input
                  id="lf-global-search"
                  aria-label="Search"
                  placeholder={search.placeholder || 'Search by title, author, ISBN or barcode…'}
                  value={search.value}
                  onChange={(e) => search.onChange(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && search.onSubmit?.()}
                />
                <button className="search-go" aria-label="Search" onClick={() => search.onSubmit?.()}><Search size={18} /></button>
              </div>
              <button className="scan-btn" title="Scan barcode" onClick={() => document.getElementById('lf-global-search')?.focus()}>
                <ScanLine size={17} /> Scan
              </button>
            </>
          )}
          <div className="topbar-actions">
            {actions}
            <span className="live-chip"><span className="dot online" /> Live</span>
          </div>
        </header>
        <main className="page">{children}</main>
      </div>
    </div>
  );
}

export function PageHead({ title, subtitle, action }) {
  return (
    <div className="page-head">
      <div><h2>{title}</h2>{subtitle && <p className="muted">{subtitle}</p>}</div>
      {action}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, suffix, tone = 'violet' }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}>{Icon && <Icon size={20} strokeWidth={1.9} />}</div>
      <div className="stat-body">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value ?? '–'}{suffix && <small>{suffix}</small>}</strong>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="empty-state">
      {Icon && <div className="empty-icon"><Icon size={26} strokeWidth={1.6} /></div>}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

/* ---------- Seat map ---------- */
export function SeatMap({ seats = [], selectedId, onSelect, disabled = false }) {
  const groups = seats.reduce((acc, s) => {
    const key = s.location || 'Library';
    (acc[key] ||= []).push(s);
    return acc;
  }, {});

  return (
    <div className="seat-map">
      {Object.entries(groups).map(([zone, list]) => (
        <div className="seat-zone" key={zone}>
          <div className="zone-head"><span>{zone}</span><small>{list.length} seats</small></div>
          <div className="seat-grid">
            {list.map((s) => {
              const selected = selectedId === s._id;
              const clickable = !disabled && s.status === 'available';
              return (
                <button
                  key={s._id}
                  className={`seat ${s.status} ${selected ? 'selected' : ''}`}
                  disabled={!clickable && !selected}
                  onClick={() => clickable && onSelect?.(s)}
                  title={`${s.seatNumber} · ${s.status}`}
                >
                  <span className="seat-num">{s.seatNumber}</span>
                  <span className="seat-state">{s.status === 'available' ? 'Free' : s.status === 'occupied' ? 'Taken' : 'Closed'}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {!seats.length && <p className="muted">No seats have been added yet.</p>}
    </div>
  );
}

export function SeatLegend() {
  return (
    <div className="seat-legend">
      <span><i className="legend-swatch available" /> Available</span>
      <span><i className="legend-swatch selected" /> Selected</span>
      <span><i className="legend-swatch occupied" /> Occupied</span>
      <span><i className="legend-swatch maintenance" /> Maintenance</span>
    </div>
  );
}

/* ---------- Circular countdown ---------- */
export function TimerRing({ remainingMs = 0, totalMs = 0, warn = false }) {
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const pct = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  return (
    <div className={`timer-ring ${warn ? 'warn' : ''}`}>
      <svg viewBox="0 0 260 260" aria-hidden="true">
        <circle className="ring-track" cx="130" cy="130" r={radius} />
        <circle
          className="ring-progress"
          cx="130" cy="130" r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - pct)}
        />
      </svg>
      <div className="ring-centre">
        <strong>{fmt(remainingMs)}</strong>
        <span>remaining</span>
      </div>
    </div>
  );
}
