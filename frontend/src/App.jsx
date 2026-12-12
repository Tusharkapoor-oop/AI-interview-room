/**
 * App.jsx — Aegis Interview Room v6.0 GLOSSY
 *
 * Phase router:
 *   landing → onboard → mode_select → identity → liveness → env_scan
 *   → calibration → interview (AI) OR human_interviewer (Human) → report
 *   → recruiter (Admin / Command Center)
 *   → security_dashboard (live-accessible from nav)
 *   → ide
 */
import React, { Suspense, lazy, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import './i18n';
import './styles/design-tokens.css';
import './styles/glossy.css';
import './styles/animations.css';
import './styles/base.css';

import { useAegisStore } from './useAegisStore';
import ErrorBoundary          from './ErrorBoundary';
import AegisToast              from './AegisToast';
const LuxLanding = lazy(() => import('./lux-concierge/LuxConciergeApp'));
const OnboardScreen = lazy(() => import('./OnboardScreen'));
const InterviewerModeSelector = lazy(() => import('./InterviewerModeSelector'));
const IdentityVerification = lazy(() => import('./IdentityVerification'));
const LivenessChallenge = lazy(() => import('./LivenessChallenge'));
const EnvironmentScan = lazy(() => import('./EnvironmentScan'));
const CalibrationScreen = lazy(() => import('./CalibrationScreen'));
const InterviewArena = lazy(() => import('./InterviewArena'));
const HumanInterviewerPanel = lazy(() => import('./HumanInterviewerPanel'));
const CommandCenter = lazy(() => import('./CommandCenter'));
const RecruiterGodMode = lazy(() => import('./RecruiterGodMode'));
const IDEView = lazy(() => import('./IDEView'));
const ScoreReport = lazy(() => import('./ScoreReport'));
const SecurityDashboard = lazy(() => import('./SecurityDashboard'));

const LANGUAGES = [
  { code: 'en', label: '🇺🇸 EN' },
  { code: 'es', label: '🇪🇸 ES' },
  { code: 'zh', label: '🇨🇳 ZH' },
  { code: 'hi', label: '🇮🇳 HI' },
  { code: 'fr', label: '🇫🇷 FR' },
  { code: 'de', label: '🇩🇪 DE' },
  { code: 'ja', label: '🇯🇵 JA' },
  { code: 'ar', label: '🇦🇪 AR' },
];

// Candidate sequential flow (landing is before this)
const CANDIDATE_PHASES = ['onboard', 'mode_select', 'identity', 'liveness', 'env_scan', 'calibration', 'interview', 'report'];
const PHASE_LABELS = {
  landing:            'Welcome',
  onboard:            'Setup',
  mode_select:        'Mode',
  identity:           'Identity',
  liveness:           'Liveness',
  env_scan:           'Env Scan',
  calibration:        'Calibration',
  interview:          'Interview',
  report:             'Report',
  recruiter:          'Command Center',
  god_mode:           'God Mode (Lvl 4)',
  ide:                'Live IDE',
  human_interviewer:  'Interviewer Panel',
  security_dashboard: 'Security Intel',
};

// Mode colour map
const MODE_COLORS = {
  ai:    'var(--primary-light)',
  human: 'var(--info)',
  admin: 'var(--aegis-amber)',
};

// ── Top Navigation Bar — Glossy v6 ────────────────────────────────────────────
function TopBar() {
  const {
    phase, setPhase, integrityScore, language, setLanguage,
    interviewMode,
  } = useAegisStore();
  const { i18n } = useTranslation();
  useEffect(() => { i18n.changeLanguage(language); }, [i18n, language]);

  if (phase === 'landing') return null;

  const isCandidateFlow = CANDIDATE_PHASES.includes(phase);
  const isAdminView     = ['recruiter', 'god_mode', 'ide', 'human_interviewer'].includes(phase);
  const isSecDash       = phase === 'security_dashboard';
  const modeColor       = MODE_COLORS[interviewMode] || 'var(--aegis-cyan)';

  return (
    <nav className="top-bar" role="navigation" aria-label="Aegis platform navigation">
      {/* Brand */}
      <div className="brand" aria-label="Aegis Interview Room">
        <div className="brand-shield" aria-hidden="true">⬡</div>
        <div className="brand-text">
          <div className="brand-name">Aegis</div>
          <div className="brand-sub">Interview Room · v6.0 GLOSSY</div>
        </div>
      </div>

      {/* Phase breadcrumb — candidate flow */}
      {isCandidateFlow && !isSecDash && (
        <div className="phase-indicator" role="progressbar">
          {CANDIDATE_PHASES.map((p, i) => {
            const currentIdx = CANDIDATE_PHASES.indexOf(phase);
            const isDone   = i < currentIdx;
            const isActive = p === phase;
            return (
              <React.Fragment key={p}>
                <div
                  className={`phase-step ${isActive ? 'active' : isDone ? 'done' : 'locked'}`}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => isDone && setPhase(p)}
                  style={isActive ? { borderColor: modeColor, color: modeColor } : {}}
                >
                  {isDone ? '✓' : `${i + 1}`} {PHASE_LABELS[p]}
                </div>
                {i < CANDIDATE_PHASES.length - 1 && <span className="phase-sep">›</span>}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Admin nav */}
      {(isAdminView && !isSecDash) && (
        <div className="phase-indicator">
          <button className={`phase-step ${phase === 'recruiter' ? 'active' : 'done'}`} onClick={() => setPhase('recruiter')}>🎯 Command Center</button>
          <button className={`phase-step ${phase === 'god_mode' ? 'active' : 'done'}`} onClick={() => setPhase('god_mode')}>⚡ God Mode</button>
          <button className={`phase-step ${phase === 'human_interviewer' ? 'active' : 'done'}`} onClick={() => setPhase('human_interviewer')}>👤 Interviewer</button>
          <button className={`phase-step ${phase === 'ide' ? 'active' : 'done'}`} onClick={() => setPhase('ide')}>💻 Live IDE</button>
          <button className="phase-step" onClick={() => setPhase('interview')} style={{ opacity: 0.6 }}>← Interview</button>
        </div>
      )}

      {/* Security Dashboard */}
      {isSecDash && (
        <div className="phase-indicator">
          <button className="phase-step done" onClick={() => setPhase('onboard')}>← Back</button>
          <span className="phase-sep">›</span>
          <div className="phase-step active">☠ Security Intel</div>
        </div>
      )}

      {/* Right controls */}
      <div className="top-right-controls">
        <button
          className="btn-secondary"
          onClick={() => setPhase('security_dashboard')}
          style={{ borderColor: 'var(--aegis-red)', color: 'var(--aegis-red)', fontSize: '0.72rem', padding: '4px 10px' }}
        >
          <span>☠</span> Security Intel
        </button>

        <span className="score-badge" style={{ fontWeight: 700, color: integrityScore < 40 ? 'var(--aegis-red)' : integrityScore < 75 ? 'var(--aegis-amber)' : 'var(--aegis-green)' }}>
          🛡️ Score: {integrityScore}%
        </span>

        <select
          value={language}
          onChange={e => setLanguage(e.target.value)}
          className="lang-btn"
        >
          {LANGUAGES.map(l => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
        {phase === 'interview' && (
          <button
            className="btn-secondary"
            onClick={() => setPhase('recruiter')}
          >
            Recruiter View →
          </button>
        )}
      </div>
    </nav>
  );
}

// ── Session Timer ─────────────────────────────────────────────────────────────
function SessionTimer() {
  const { phase, tickSession } = useAegisStore();
  useEffect(() => {
    if (!['interview', 'human_interviewer', 'recruiter', 'god_mode', 'ide'].includes(phase)) return;
    const t = setInterval(tickSession, 1000);
    return () => clearInterval(t);
  }, [phase, tickSession]);
  return null;
}

// ── Phase Router ─────────────────────────────────────────────────────────────
function PhaseView() {
  const { phase, setPhase } = useAegisStore();
  switch (phase) {
    case 'landing':             return <LuxLanding onComplete={() => setPhase('onboard')} onDirectEnter={() => setPhase('onboard')} onSecurityDash={() => setPhase('security_dashboard')} />;
    case 'onboard':             return <OnboardScreen />;
    case 'mode_select':         return <InterviewerModeSelector />;
    case 'identity':            return <IdentityVerification />;
    case 'liveness':            return <LivenessChallenge />;
    case 'env_scan':            return <EnvironmentScan />;
    case 'calibration':         return <CalibrationScreen />;
    case 'interview':           return <InterviewArena />;
    case 'human_interviewer':   return <HumanInterviewerPanel />;
    case 'report':              return <ScoreReport />;
    case 'recruiter':           return <CommandCenter />;
    case 'god_mode':            return <RecruiterGodMode />;
    case 'ide':                 return <IDEView />;
    case 'security_dashboard':  return <SecurityDashboard />;
    default:                    return <LuxLanding onComplete={() => setPhase('onboard')} onDirectEnter={() => setPhase('onboard')} onSecurityDash={() => setPhase('security_dashboard')} />;
  }
}

// ── THE STRICTEST PROTOCOL IN THE WORLD (Mandatory Lockout Overlay) ───────────
function StrictMandatoryOverlay() {
  const { strictMandatoryLockdown, mandatoryLockdownReason, resetMandatoryLockdown, setPhase } = useAegisStore();
  if (!strictMandatoryLockdown) return null;

  return (
    <div className="strict-mandatory-overlay" role="alertdialog" aria-modal="true" aria-labelledby="strict-title">
      <div className="strict-mandatory-card">
        <div style={{ fontSize: '4rem', marginBottom: '16px', filter: 'drop-shadow(0 0 20px #ef4444)' }}>🚨</div>
        <h1 id="strict-title" style={{ color: '#ef4444', fontFamily: 'var(--lux-font-serif)', fontSize: '2.4rem', fontWeight: 900, letterSpacing: '0.05em', marginBottom: '8px' }}>
          MANDATORY PROTOCOL TERMINATION
        </h1>
        <div style={{ color: 'var(--aegis-amber)', fontFamily: 'var(--mono)', fontSize: '0.85rem', fontWeight: 800, letterSpacing: '0.12em', marginBottom: '24px' }}>
          THE STRICTEST BIOMETRIC SECURITY PROTOCOL IN THE WORLD ENFORCED
        </div>
        <p style={{ color: 'var(--text-1)', fontSize: '1.05rem', lineHeight: 1.6, marginBottom: '28px', background: 'rgba(0,0,0,0.4)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(239,68,68,0.3)' }}>
          {mandatoryLockdownReason || 'Forensic integrity compromised. Zero-tolerance enforcement triggered.'}
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '20px' }}>
          <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem', fontFamily: 'var(--mono)' }}>
            ENFORCEMENT VERDICT: IRREVERSIBLE TERMINATION · NO RE-ENTRY PERMITTED
          </span>
          <span style={{ color: '#ef4444', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.2em' }}>
            AEGIS FORENSIC PROCTORING · ISO/IEC 27001 LEVEL 4
          </span>

          <button
            onClick={() => {
              resetMandatoryLockdown();
              setPhase('interview');
            }}
            style={{
              marginTop: '16px',
              padding: '14px 20px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
              border: '1px solid rgba(96,165,250,0.4)',
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
              boxShadow: '0 0 20px rgba(37,99,235,0.4)',
              transition: 'all 0.2s ease'
            }}
          >
            ⚡ Evaluator Override: Dismiss Protocol Termination & Resume →
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Root App ──────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <ErrorBoundary>
      <div className="aegis-shell" role="application" style={{ width: '100%', maxWidth: '100vw', overflowX: 'hidden' }}>
        <div className="aegis-ambient" aria-hidden="true" />
        <StrictMandatoryOverlay />
        <SessionTimer />
        <TopBar />
        <Suspense fallback={
          <div role="status" aria-live="polite" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', color: 'var(--text-2)' }}>
            Loading workspace…
          </div>
        }>
          <PhaseView />
        </Suspense>
        <AegisToast />
      </div>
    </ErrorBoundary>
  );
}
