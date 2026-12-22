import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Armchair, ArrowRight, BookOpen, Coffee, Pencil, Sparkles, Timer, X,
} from 'lucide-react';
import { TimerRing } from './components.jsx';
import { fmt } from './utils.js';

const LAUNCH_MS = 7000;

function StudyBackdrop() {
  return (
    <div className="study-bg" aria-hidden="true">
      <div className="study-orb study-orb-a" />
      <div className="study-orb study-orb-b" />
      <div className="study-grid" />
      <div className="study-vignette" />
    </div>
  );
}

function StudyDoodles({ compact = false }) {
  const bits = [
    { icon: Sparkles, cls: 'd1' },
    { icon: BookOpen, cls: 'd2' },
    { icon: Coffee, cls: 'd3' },
    { icon: Pencil, cls: 'd4' },
    { icon: Timer, cls: 'd5' },
    { icon: Armchair, cls: 'd6' },
  ];
  return (
    <div className={`study-doodles ${compact ? 'compact' : ''}`} aria-hidden="true">
      {bits.map(({ icon: Icon, cls }) => (
        <div key={cls} className={`study-doodle ${cls}`}><Icon size={26} strokeWidth={1.5} /></div>
      ))}
      <svg className="study-scribble" viewBox="0 0 520 60" preserveAspectRatio="none">
        <path d="M8 34 C 110 8, 205 50, 300 24 S 460 6, 512 32" />
      </svg>
    </div>
  );
}

function useEscape(close) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') close?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);
}

/** The celebratory full-screen moment shown the second a seat is booked. */
export function StudyLaunch({ seatNumber, remainingMs, onEnter, onClose }) {
  useEscape(onClose);
  useEffect(() => {
    const t = setTimeout(onEnter, LAUNCH_MS);
    return () => clearTimeout(t);
  }, [onEnter]);

  return (
    <motion.div className="study-screen study-launch" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
      <StudyBackdrop />
      <StudyDoodles />

      <button className="study-x" onClick={onClose} aria-label="Close intro"><X size={20} /></button>

      <div className="study-launch-inner">
        <motion.div className="study-kicker" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <span className="study-live-dot" /> Session started · Seat {seatNumber || '—'}
        </motion.div>

        <motion.p className="study-lead" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          Your time starts now
        </motion.p>

        <div className="study-title-block">
          <div className="study-title" aria-label="Let's Study">
            {["Let's", 'Study'].map((word, i) => (
              <motion.span
                className="study-word"
                key={word}
                initial={{ opacity: 0, y: 80, rotateX: -75, filter: 'blur(12px)' }}
                animate={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
                transition={{ delay: 0.35 + i * 0.2, type: 'spring', stiffness: 110, damping: 14 }}
              >{word}</motion.span>
            ))}
          </div>
          <motion.div className="study-reflect" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 0.55 }} transition={{ delay: 0.9, duration: 0.8 }}>
            Let's Study
          </motion.div>
        </div>

        <motion.div className="study-timer-pill" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.05, type: 'spring', stiffness: 160, damping: 16 }}>
          <Timer size={17} />
          <span className="study-timer">{fmt(remainingMs)}</span>
          <span className="study-timer-label">on the clock</span>
        </motion.div>

        <motion.div className="study-actions" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.25 }}>
          <button className="study-btn primary" onClick={onEnter}>Enter focus mode <ArrowRight size={18} /></button>
          <button className="study-btn ghost" onClick={onClose}>Back to portal</button>
        </motion.div>
        <motion.p className="study-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }}>
          Focus mode opens automatically in a moment · press Esc to skip
        </motion.p>
      </div>

      <div className="study-progress" aria-hidden="true"><i /></div>
    </motion.div>
  );
}

/** Distraction-free full screen timer that stays in sync with the server. */
export function StudyFocus({ session, seatNumber, remainingMs, totalMs, onClose, onEnd }) {
  useEscape(onClose);
  const warn = remainingMs < 5 * 60000;

  return (
    <motion.div className={`study-screen study-focus ${warn ? 'is-warning' : ''}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
      <StudyBackdrop />
      <StudyDoodles compact />

      <header className="study-top">
        <div className="study-brand">LIBFLOW<span>.</span> <small>focus mode</small></div>
        <div className="study-top-right">
          <span className="study-live"><span className="study-live-dot" /> Reading now</span>
          <button className="study-x inline" onClick={onClose} aria-label="Exit focus mode"><X size={19} /></button>
        </div>
      </header>

      <div className="study-focus-inner">
        <motion.p className="study-kicker" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          Seat {seatNumber || session?.seatId?.seatNumber || '—'} · make it count
        </motion.p>

        <motion.div className="study-focus-ring" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}>
          <TimerRing remainingMs={remainingMs} totalMs={totalMs} warn={warn} />
        </motion.div>

        <motion.h1 className="study-focus-title" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
          Let's study.
        </motion.h1>
        <motion.p className="study-focus-sub" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
          {warn ? 'Almost there — finish strong.' : 'One page, one minute at a time.'}
        </motion.p>

        <div className="study-focus-chips">
          <span><Timer size={15} /> {fmt(remainingMs)} left</span>
          <span><Armchair size={15} /> Seat {seatNumber || session?.seatId?.seatNumber || '—'}</span>
          <span><Sparkles size={15} /> Focus mode on</span>
        </div>

        <div className="study-focus-actions">
          <button className="study-btn ghost" onClick={onClose}>Back to portal</button>
          <button className="study-btn danger" onClick={onEnd}>End session</button>
        </div>
        <p className="study-hint">Your timer is set by the server — refreshing won't reset it.</p>
      </div>
    </motion.div>
  );
}

export function StudyOverlays({ launch, focus, session, seatNumber, remainingMs, totalMs, onEnter, onCloseLaunch, onCloseFocus, onEnd }) {
  return (
    <AnimatePresence mode="wait">
      {launch && !focus && (
        <StudyLaunch key="launch" seatNumber={seatNumber} remainingMs={remainingMs} onEnter={onEnter} onClose={onCloseLaunch} />
      )}
      {focus && session && (
        <StudyFocus key="focus" session={session} seatNumber={seatNumber} remainingMs={remainingMs} totalMs={totalMs} onClose={onCloseFocus} onEnd={onEnd} />
      )}
    </AnimatePresence>
  );
}
