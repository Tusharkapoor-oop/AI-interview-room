import React, { useState, useEffect, useRef } from 'react';

const SUBHEADS = [
  'An elite, non-disruptive AI proctoring sanctuary powered by edge WebGPU biometrics.',
  'Gaze, voice, keystrokes and pulse — fused live into one integrity verdict.',
  'Fail-closed security that protects honest candidates and the brands that hire them.',
];

const STATS = [
  { value: '12', label: 'Protocol layers' },
  { value: '468', label: 'Facial landmarks / frame' },
  { value: '<16ms', label: 'Edge inference latency' },
  { value: '100%', label: 'Fail-closed enforcement' },
];

export default function LuxConciergeHero({ onBegin, onExplore, onDirectEnter, onSecurityDash }) {
  const [typedText, setTypedText] = useState('');
  const [phase, setPhase] = useState(0); // index into SUBHEADS
  const [countUpDone, setCountUpDone] = useState(false);
  const rafRef = useRef(null);

  /* Typewriter that respects prefers-reduced-motion */
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      const t = setTimeout(() => setTypedText(SUBHEADS[0]), 0);
      return () => clearTimeout(t);
    }

    let i = 0;
    let hold = 0;
    let deleting = false;
    const full = SUBHEADS[phase];

    const tick = () => {
      if (!deleting) {
        i += 1;
        setTypedText(full.slice(0, i));
        if (i >= full.length) {
          deleting = true;
          hold = 42; // ~1.5s at 35ms steps
        }
      } else if (hold > 0) {
        hold -= 1;
      } else {
        i -= 2;
        if (i <= 0) {
          i = 0;
          setTypedText('');
          setPhase((phase + 1) % SUBHEADS.length);
          return;
        }
        setTypedText(full.slice(0, i));
      }
      rafRef.current = setTimeout(tick, 35);
    };

    rafRef.current = setTimeout(tick, 35);
    return () => clearTimeout(rafRef.current);
  }, [phase]);

  /* Count-up the trust stats once when they scroll into view */
  useEffect(() => {
    const el = document.getElementById('lux-hero-stats');
    if (!el) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      const t = setTimeout(() => setCountUpDone(true), 0);
      return () => clearTimeout(t);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setCountUpDone(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section className="lux-hero" aria-labelledby="hero-heading">
      <div className="lux-hero-particles" aria-hidden="true" />

      <div className="lux-hero-content">
        <span className="lux-hero-badge">
          <span className="lux-hero-badge-dot" aria-hidden="true" />
          Sovereign Archonate Grade · v6.0 Gloss
        </span>

        <h1 id="hero-heading" className="lux-heading-serif" style={{ marginBottom: '24px' }}>
          Where Absolute Security
          <br />
          <span className="lux-hero-accent">Meets Cinematic Exclusivity</span>
        </h1>

        <p
          className="lux-body-sans"
          style={{ minHeight: '60px', maxWidth: '680px', margin: '0 auto 40px auto' }}
          aria-live="polite"
        >
          {typedText}
          <span className="lux-type-caret" aria-hidden="true" />
        </p>

        <div style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            className="lux-btn-primary"
            onClick={onBegin}
            aria-label="Begin your interview journey and open concierge"
          >
            Begin Onboarding Tour ✨
          </button>
          <button
            className="lux-btn-primary lux-btn-direct"
            onClick={onDirectEnter}
            aria-label="Launch Live Interview Room Directly"
          >
            ⚡ Enter Live Interview Room →
          </button>
          <button
            className="lux-btn-ghost lux-btn-danger"
            onClick={onSecurityDash}
            aria-label="View Security Forensics Dashboard"
          >
            🛡️ Security Intel Dashboard
          </button>
          <button
            className="lux-btn-ghost"
            onClick={onExplore}
            aria-label="Explore platform features"
          >
            Explore Specs ↓
          </button>
        </div>

        <dl id="lux-hero-stats" className={`lux-hero-stats ${countUpDone ? 'is-live' : ''}`}>
          {STATS.map((s) => (
            <div key={s.label} className="lux-stat">
              <dd className="lux-stat-value">{s.value}</dd>
              <dt className="lux-stat-label">{s.label}</dt>
            </div>
          ))}
        </dl>
      </div>

      {/* Glossy engine showcase panel */}
      <div className="lux-hero-showcase" role="img" aria-label="Fail-closed Wasm engine and dual-modal PLR telemetry">
        <div className="lux-showcase-glow" aria-hidden="true" />
        <div className="lux-showcase-shield" aria-hidden="true">🛡️</div>
        <div className="lux-ui-sans lux-showcase-title">
          Fail-Closed Wasm Engine &amp; Dual-Modal PLR Telemetry
        </div>
        <div className="lux-showcase-sub">
          Interview video is transmitted to the interview service for analysis.
        </div>
        <div className="lux-showcase-chips" aria-hidden="true">
          <span>WebGPU sandbox</span>
          <span>468-pt gaze fusion</span>
          <span>PLR liveness</span>
          <span>SHA-256 audit seal</span>
        </div>
      </div>
    </section>
  );
}
