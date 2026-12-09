import { Link } from 'react-router-dom';
import {
  MessageSquare,
  Link2,
  Phone,
  BookOpen,
  Gamepad2,
  PhoneCall,
  AlertTriangle,
  Users,
  Radio,
  Play,
  ArrowRight,
  Shield,
} from 'lucide-react';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { DEFAULT_CALL_SCENARIOS } from '../data/callScenarios';

interface CheckCard {
  icon: React.ReactNode;
  labelKey: string;
  to: string;
  color: string;
  bg: string;
  description: string;
}

const CHECKS: CheckCard[] = [
  { icon: <Phone size={24} />, labelKey: 'checkCall', to: '/check/call', color: '#6366f1', bg: '#ede9fe', description: 'Live Call Guardian' },
  { icon: <MessageSquare size={24} />, labelKey: 'checkMessage', to: '/check/message', color: '#0284c7', bg: '#e0f2fe', description: 'SMS, WhatsApp, Email' },
  { icon: <Link2 size={24} />, labelKey: 'checkLink', to: '/check/link', color: '#059669', bg: '#d1fae5', description: 'Suspicious Website' },
  { icon: <Gamepad2 size={24} />, labelKey: 'simulateTitle', to: '/simulate', color: '#d97706', bg: '#fef3c7', description: 'Scam Quiz Trainer' },
  { icon: <BookOpen size={24} />, labelKey: 'learn', to: '/learn', color: '#7c3aed', bg: '#f5f3ff', description: 'Safety Lessons' },
  { icon: <PhoneCall size={24} />, labelKey: 'helplinesTitle', to: '/helplines', color: '#dc2626', bg: '#fee2e2', description: '1930 & Helplines' },
];

export default function HomePage() {
  const { t } = useLang();
  const { user } = useAuth();
  const { startCall } = useCall();

  return (
    <div className="page">
      {/* ── User Greeting Header ───────────────────────────────────────────── */}
      <div style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: 46,
                height: 46,
                background: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 100%)',
                borderRadius: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 16px rgba(67, 56, 202, 0.25)',
              }}
            >
              <Shield size={24} color="#ffffff" />
            </div>
            <div>
              <div style={{ fontSize: '0.785rem', color: '#64748b', fontWeight: 600 }}>
                {t('welcomeBack')}
              </div>
              <h1 style={{ fontSize: '1.25rem', margin: 0, fontWeight: 800, color: '#0f172a' }}>
                {user?.name}
              </h1>
            </div>
          </div>

          <div
            style={{
              backgroundColor: '#ecfdf5',
              border: '1px solid #a7f3d0',
              padding: '0.35rem 0.65rem',
              borderRadius: '999px',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.75rem',
              color: '#065f46',
              fontWeight: 700,
            }}
          >
            <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: '#10b981' }} />
            Active Shield
          </div>
        </div>
      </div>

      {/* ── FLAGSHIP: DIRECT ANDROID IN-CALL DIALER LAUNCHER ──────────────── */}
      <div
        style={{
          background: 'linear-gradient(135deg, #090d16 0%, #1e1b4b 100%)',
          borderRadius: '1.5rem',
          padding: '1.25rem',
          color: '#ffffff',
          marginBottom: '1.5rem',
          boxShadow: '0 15px 35px -5px rgba(30, 27, 75, 0.4), 0 0 20px rgba(99, 102, 241, 0.15)',
          border: '1px solid rgba(99, 102, 241, 0.3)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
          <div
            style={{
              padding: '0.2rem 0.5rem',
              borderRadius: '0.375rem',
              backgroundColor: '#dc2626',
              fontSize: '0.7rem',
              fontWeight: 800,
              letterSpacing: '0.05em',
            }}
          >
            DIRECT IN-CALL
          </div>
          <span style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
            Interactive Android Call Screen
          </span>
        </div>

        <h2 style={{ margin: '0 0 0.35rem', color: '#ffffff', fontSize: '1.2rem', fontWeight: 800 }}>
          Direct In-Call Fraud Monitor 📞
        </h2>

        <p style={{ margin: '0 0 1rem', fontSize: '0.825rem', color: '#cbd5e1', lineHeight: 1.45 }}>
          Experience true in-call protection! Tap below to open the phone call screen with the <strong>ScamSathi Shield</strong> right on the dialer. It detects speech, flags scam triggers in real-time, and registers complaints with 1 tap.
        </p>

        {/* Quick Launch Buttons */}
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => startCall(DEFAULT_CALL_SCENARIOS[0])}
            style={{
              flex: '1 1 180px',
              backgroundColor: '#4338ca',
              color: '#ffffff',
              border: 'none',
              padding: '0.75rem 1rem',
              borderRadius: '0.75rem',
              fontWeight: 700,
              fontSize: '0.875rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              boxShadow: '0 4px 12px rgba(67, 56, 202, 0.4)',
            }}
          >
            <Play size={16} />
            Test Digital Arrest Call
          </button>

          <button
            type="button"
            onClick={() => startCall(DEFAULT_CALL_SCENARIOS[1])}
            style={{
              flex: '1 1 180px',
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
              color: '#ffffff',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              padding: '0.75rem 1rem',
              borderRadius: '0.75rem',
              fontWeight: 600,
              fontSize: '0.875rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
            }}
          >
            <Radio size={16} color="#38bdf8" />
            Test Bank OTP Call
          </button>
        </div>
      </div>

      {/* ── Main Feature Grid (Bespoke Android Pill Cards) ──────────────────── */}
      <div style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
            {t('whatToCheck')}
          </h2>
          <Link
            to="/check/call"
            style={{ fontSize: '0.8rem', color: '#4338ca', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.2rem', textDecoration: 'none' }}
          >
            Call Shield <ArrowRight size={14} />
          </Link>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.85rem' }}>
          {CHECKS.map((c) => (
            <Link
              key={c.to + c.labelKey}
              to={c.to}
              id={`check-card-${c.labelKey}`}
              style={{
                textDecoration: 'none',
                backgroundColor: '#ffffff',
                borderRadius: '1.25rem',
                padding: '1.1rem 1rem',
                border: '1px solid #e2e8f0',
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
                transition: 'transform 0.15s ease, box-shadow 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'none')}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: '0.85rem',
                  backgroundColor: c.bg,
                  color: c.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {c.icon}
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>
                  {t(c.labelKey as Parameters<typeof t>[0]) as string}
                </div>
                <div style={{ fontSize: '0.725rem', color: '#64748b', marginTop: '0.15rem' }}>
                  {c.description}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Emergency Action Card ──────────────────────────────────────────── */}
      <div
        style={{
          background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)',
          border: '1.5px solid #fca5a5',
          borderRadius: '1.25rem',
          padding: '1.15rem',
          marginBottom: '1.25rem',
          boxShadow: '0 4px 14px rgba(220, 38, 38, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
          <AlertTriangle size={20} color="#dc2626" />
          <strong style={{ fontSize: '0.95rem', color: '#991b1b' }}>Emergency Safety Action</strong>
        </div>
        <p style={{ fontSize: '0.825rem', color: '#7f1d1d', margin: '0 0 0.85rem', lineHeight: 1.4 }}>
          If money was debited or a caller is intimidating you right now, do not panic. Call the cyber fraud hotline immediately.
        </p>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <a
            href="tel:1930"
            className="btn btn-danger"
            style={{
              flex: 1,
              backgroundColor: '#dc2626',
              color: '#ffffff',
              fontSize: '0.85rem',
              fontWeight: 700,
              minHeight: '44px',
              padding: '0 1rem',
              borderRadius: '0.75rem',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
            }}
          >
            <PhoneCall size={16} /> Dial 1930 Helpline
          </a>
          <Link
            to="/emergency"
            className="btn btn-secondary"
            style={{
              backgroundColor: '#ffffff',
              color: '#991b1b',
              border: '1px solid #f87171',
              fontSize: '0.85rem',
              fontWeight: 600,
              minHeight: '44px',
              padding: '0 1rem',
              borderRadius: '0.75rem',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            Emergency Guide
          </Link>
        </div>
      </div>

      {/* ── Trusted Contacts Quick Access ─────────────────────────────────── */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '1.25rem',
          padding: '1.15rem',
          border: '1px solid #e2e8f0',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#1e293b' }}>
            {t('trustedContacts')}
          </h3>
          <Link
            to="/trusted-contacts"
            style={{ fontSize: '0.8rem', color: '#4338ca', fontWeight: 600, textDecoration: 'none' }}
          >
            Manage
          </Link>
        </div>
        <Link
          to="/trusted-contacts"
          className="btn btn-secondary btn-full"
          style={{
            textDecoration: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            minHeight: '46px',
            fontSize: '0.875rem',
            borderRadius: '0.75rem',
            fontWeight: 600,
          }}
        >
          <Users size={16} />
          {t('callTrustedContact')}
        </Link>
      </div>
    </div>
  );
}
