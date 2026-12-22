import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Check, Clock3, Armchair, CalendarCheck2, BarChart3,
  BookOpen, Radio, ShieldCheck, Sparkles, Menu, X, Users, Star, TimerReset,
} from 'lucide-react';
import { api } from './api.js';
import { Logo, ClockVisual, Reveal, SectionHeading } from './components.jsx';

const STEPS = [
  { icon: CalendarCheck2, title: 'Subscribe', text: 'Choose a reading package that fits your schedule — daily hours, validity, and total time, all transparent.' },
  { icon: Armchair, title: 'Reserve', text: 'Pick a real seat from the live floor map. Occupied seats are blocked the moment someone starts a session.' },
  { icon: TimerReset, title: 'Focus', text: 'A server-authoritative timer tracks every minute. Your seat releases itself automatically when time is up.' },
];

const FEATURES = [
  { icon: Armchair, title: 'Smart seat allocation', text: 'Live availability with atomic locking — no double bookings, ever.' },
  { icon: Clock3, title: 'Real-time reading timer', text: 'A countdown you can trust, synced to the server and safe after refresh.' },
  { icon: Sparkles, title: 'Flexible memberships', text: 'Daily and monthly limits configured by your library admins.' },
  { icon: BarChart3, title: 'Reading-hour tracking', text: 'Every session recorded, every minute accounted for.' },
  { icon: Radio, title: 'Live seat availability', text: 'Socket.IO updates push seat changes to every screen instantly.' },
  { icon: BookOpen, title: 'Personal reading history', text: 'Look back on what you read and how long you focused.' },
];

const PREVIEW_SEATS = Array.from({ length: 36 }, (_, i) => {
  if ([3, 9, 16, 25].includes(i)) return 'held';
  if ([5, 12, 20, 31, 34].includes(i)) return 'taken';
  if ([27].includes(i)) return 'off';
  return '';
});

export default function Landing() {
  const [plans, setPlans] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api.get('/subscriptions').then((r) => setPlans(r.data || [])).catch(() => {});
  }, []);

  return (
    <div className="landing">
      <nav className="site-nav">
        <div className="container nav-inner">
          <Logo />
          <div className={`nav-links ${open ? 'open' : ''}`}>
            <a href="#how-it-works" onClick={() => setOpen(false)}>How it works</a>
            <a href="#features" onClick={() => setOpen(false)}>Features</a>
            <a href="#experience" onClick={() => setOpen(false)}>Live library</a>
            <a href="#plans" onClick={() => setOpen(false)}>Plans</a>
          </div>
          <div className="nav-cta">
            <Link className="btn btn-ghost" to="/login">Log in</Link>
            <Link className="btn btn-primary" to="/register">Get started <ArrowUpRight size={16} /></Link>
            <button className="mobile-toggle" onClick={() => setOpen(!open)} aria-label="Toggle menu">
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <header className="hero" id="home">
        <div className="container hero-grid">
          <Reveal className="hero-copy">
            <span className="hero-eyebrow"><Sparkles size={14} /> Smart Library Seat &amp; Time Management</span>
            <h1>
              <span className="line">Your Space.</span>
              <span className="line">Your Time.</span>
              <span className="line accent">Your Flow.</span>
            </h1>
            <p className="hero-desc">
              A smarter way to experience your library. Reserve your seat, manage your reading hours,
              and focus on what actually matters — we handle the rest.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/register">Explore LibFlow <ArrowRight size={17} /></Link>
              <a className="btn" href="#plans">View membership plans</a>
            </div>
            <div className="hero-trust">
              <div className="avatar-stack"><span>AS</span><span>RP</span><span>MK</span></div>
              <div><div style={{ display: 'flex', gap: 2, color: '#06141B' }}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size={13} fill="currentColor" />)}</div><span>Trusted by focused readers</span></div>
            </div>
            <div className="hero-stat-row">
              <div className="hero-stat"><strong>24/7</strong><span>Live seat tracking</span></div>
              <div className="hero-stat"><strong>0</strong><span>Double bookings</span></div>
              <div className="hero-stat"><strong>100%</strong><span>Hours accounted for</span></div>
            </div>
          </Reveal>
          <Reveal className="hero-art" delay={0.15} y={40}>
            <ClockVisual size={400} />
          </Reveal>
        </div>
      </header>

      {/* HOW IT WORKS */}
      <section className="section section-alt" id="how-it-works">
        <div className="container">
          <Reveal><SectionHeading center eyebrow="The journey" title="How LibFlow works" subtitle="Three simple steps between you and your next great reading session." /></Reveal>
          <div className="steps-grid">
            {STEPS.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.1}>
                <div className="step-card">
                  <span className="step-num">0{i + 1}</span>
                  <div className="step-icon"><s.icon size={24} strokeWidth={1.8} /></div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="section" id="features">
        <div className="container">
          <Reveal><SectionHeading eyebrow="Built for focus" title="Everything you need, nothing you don't" subtitle="A calm, intelligent layer on top of your library — designed to get out of your way." /></Reveal>
          <div className="feature-grid">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 0.08}>
                <div className="feature-card">
                  <div className="feature-icon"><f.icon size={20} strokeWidth={1.8} /></div>
                  <div><h3>{f.title}</h3><p>{f.text}</p></div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* LIVE EXPERIENCE */}
      <section className="section section-alt" id="experience">
        <div className="container">
          <Reveal><SectionHeading eyebrow="Live library" title="See the flow, in real time" subtitle="Every seat, every session, updated instantly across all devices. Here's a preview of the floor." /></Reveal>
          <Reveal delay={0.1}>
            <div className="seat-preview">
              <div className="preview-bar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}><Armchair size={19} color="#06141B" /> Main Hall · Floor plan</div>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '.8rem', color: '#4A5C6A' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><i className="legend-swatch available" /> Available</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><i className="legend-swatch selected" /> In session</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><i className="legend-swatch occupied" /> Occupied</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><i className="legend-swatch maintenance" /> Maintenance</span>
                </div>
              </div>
              <div className="preview-seats">
                {PREVIEW_SEATS.map((state, i) => <i key={i} className={state} />)}
              </div>
              <p className="muted" style={{ fontSize: '.78rem', marginTop: 18, marginBottom: 0 }}>
                Illustrative preview — the member dashboard uses live seat data from the server.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* PLANS */}
      <section className="section" id="plans">
        <div className="container">
          <Reveal><SectionHeading center eyebrow="Membership" title="Plans that move with you" subtitle="Simple packages configured by your library. Pick the rhythm that fits your day." /></Reveal>
          <div className="pricing-grid">
            {plans.length === 0 && [0, 1, 2].map((i) => (
              <div className="price-card" key={i}>
                <div className="price-name">Loading plans…</div>
                <div className="price-value">—</div>
                <ul className="price-list"><li><Check size={16} /> Reading hours</li></ul>
              </div>
            ))}
            {plans.map((p, i) => (
              <Reveal key={p._id} delay={i * 0.1}>
                <div className={`price-card ${i === 1 ? 'featured' : ''}`}>
                  {i === 1 && <span className="price-badge">Most popular</span>}
                  <div className="price-name">{p.packageName}</div>
                  {p.description && <p className="muted" style={{ fontSize: '.85rem', margin: '6px 0 0' }}>{p.description}</p>}
                  <div className="price-value">₹{p.price}<small> / {p.durationDays} days</small></div>
                  <ul className="price-list">
                    <li><Check size={16} /> {p.dailyHours} hours of reading each day</li>
                    <li><Check size={16} /> {p.totalHours ? `${p.totalHours} total hours` : 'Unlimited monthly hours'}</li>
                    <li><Check size={16} /> Live seat reservation</li>
                    <li><Check size={16} /> Reading history &amp; reminders</li>
                  </ul>
                  <Link className={`btn ${i === 1 ? 'btn-primary' : ''}`} to="/register">Choose {p.packageName.split(' ')[0]} <ArrowRight size={15} /></Link>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <Reveal>
            <div className="cta-band">
              <span className="hero-eyebrow" style={{ background: 'rgba(255,255,255,.16)', color: '#fff' }}><Users size={14} /> Join the flow</span>
              <h2>Make Every Reading Hour Count.</h2>
              <p>Your seat is waiting. Create your free account, pick a plan, and step into a calmer way to study.</p>
              <Link className="btn" to="/register">Join LibFlow <ArrowRight size={17} /></Link>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="footer-lf">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-col">
              <Logo />
              <p style={{ marginTop: 12, maxWidth: 260 }}>A smart library seat and time management platform. Your space. Your time. Your flow.</p>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '.78rem', color: '#6E808C' }}><ShieldCheck size={15} /> Secure, server-authoritative sessions</div>
            </div>
            <div className="footer-col"><h4>Platform</h4><a href="#how-it-works">How it works</a><a href="#features">Features</a><a href="#experience">Live library</a><a href="#plans">Plans</a></div>
            <div className="footer-col"><h4>Account</h4><Link to="/login">Log in</Link><Link to="/register">Create account</Link><Link to="/app">Member portal</Link><Link to="/admin">Admin portal</Link></div>
            <div className="footer-col"><h4>Get in touch</h4><p>Support@libflow.com</p><p>Monday – Saturday, 9am – 6pm</p></div>
          </div>
          <div className="footer-bottom"><span>© {new Date().getFullYear()} LibFlow. All rights reserved.</span><span>Designed for focus.</span></div>
        </div>
      </footer>
    </div>
  );
}
