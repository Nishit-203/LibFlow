import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Lock, Mail, Phone, Sparkles, User, ShieldCheck } from 'lucide-react';
import { useAuth } from './auth.jsx';
import { errMsg } from './api.js';
import { Logo, ClockVisual } from './components.jsx';

export default function AuthPage({ mode }) {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const isReg = mode === 'register';
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (isReg && f.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setBusy(true);
    try {
      const u = isReg ? await register(f) : await login({ email: f.email, password: f.password });
      toast.success(isReg ? 'Welcome to LibFlow!' : `Welcome back, ${u.name}!`);
      nav(u.role === 'admin' ? '/admin' : '/app');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-side">
        <Logo />
        <ClockVisual size={330} float />
        <div className="auth-side-quote">
          <h2>Your Space.<br />Your Time.<br />Your Flow.</h2>
          <p>A quieter, smarter way to read. Reserve a seat, settle in, and let LibFlow take care of the clock.</p>
        </div>
        <div className="auth-side-foot"><ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Server-secured sessions · Live seat updates</div>
      </div>

      <div className="auth-panel">
        <motion.div
          className="auth-card"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link to="/" className="btn btn-ghost btn-sm" style={{ marginBottom: 24, paddingLeft: 0 }}><ArrowLeft size={16} /> Back to home</Link>
          <div className="auth-head">
            <span className="hero-eyebrow"><Sparkles size={13} /> {isReg ? 'Start your flow' : 'Welcome back'}</span>
            <h2>{isReg ? 'Create your account' : 'Log in to LibFlow'}</h2>
            <p className="muted">{isReg ? 'A few details and your seat is waiting.' : 'Pick up right where you left off.'}</p>
          </div>

          <form className="auth-form" onSubmit={submit}>
            {isReg && (
              <div className="field">
                <label className="field-label">Full name</label>
                <div className="input-wrap"><User size={17} /><input placeholder="Your name" value={f.name} onChange={on('name')} required minLength={2} /></div>
              </div>
            )}
            <div className="field">
              <label className="field-label">Email address</label>
              <div className="input-wrap"><Mail size={17} /><input type="email" placeholder="you@example.com" value={f.email} onChange={on('email')} required /></div>
            </div>
            <div className="field">
              <label className="field-label">Password</label>
              <div className="input-wrap"><Lock size={17} /><input type="password" placeholder={isReg ? 'At least 8 characters' : 'Your password'} value={f.password} onChange={on('password')} required minLength={isReg ? 8 : undefined} /></div>
            </div>
            {isReg && (
              <div className="field">
                <label className="field-label">Phone <span className="faint">(optional)</span></label>
                <div className="input-wrap"><Phone size={17} /><input type="tel" placeholder="+91 98765 43210" value={f.phone} onChange={on('phone')} /></div>
              </div>
            )}
            <button className="btn btn-primary" disabled={busy}>
              {busy ? 'Please wait…' : isReg ? 'Create account' : 'Log in'} {!busy && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="auth-alt">
            {isReg ? <>Already have an account? <Link to="/login">Log in</Link></> : <>New to LibFlow? <Link to="/register">Create an account</Link></>}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
