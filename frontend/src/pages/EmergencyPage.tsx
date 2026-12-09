import { AlertTriangle, Phone } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { Link } from 'react-router-dom';

export default function EmergencyPage() {
  const { t } = useLang();

  const steps = t('emergencySteps') as unknown as { title: string; desc: string }[];

  return (
    <div className="page">
      {/* Header */}
      <div style={{ background: 'var(--color-red)', color: 'white', borderRadius: 'var(--radius-lg)', padding: '1.5rem', marginBottom: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
        <AlertTriangle size={32} style={{ flexShrink: 0, marginTop: '0.125rem' }} />
        <div>
          <h1 style={{ color: 'white', marginBottom: '0.375rem' }}>{t('emergencyTitle')}</h1>
          <p style={{ color: 'rgba(255,255,255,0.9)', margin: 0, fontSize: '0.95rem' }}>{t('emergencySubtitle')}</p>
        </div>
      </div>

      {/* Steps */}
      <div className="card card-elevated" style={{ marginBottom: '1.5rem' }}>
        {steps.map((step, i) => (
          <div key={i} className="step-item">
            <div className="step-number" style={{ background: i === 0 ? 'var(--color-red)' : 'var(--color-navy)' }}>
              {i + 1}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{step.title}</div>
              <div style={{ fontSize: '0.9rem', color: 'var(--color-gray-700)', lineHeight: 1.6 }}>{step.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {/* National cybercrime helpline */}
      <div className="card card-elevated" style={{ background: 'var(--color-navy)', color: 'white', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
          <Phone size={24} />
          <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>National Cybercrime Helpline</div>
        </div>
        <div style={{ fontSize: '3rem', fontWeight: 800, marginBottom: '0.5rem', letterSpacing: '0.05em' }}>1930</div>
        <div style={{ opacity: 0.8, fontSize: '0.9rem', marginBottom: '1rem' }}>Available 24×7 · Government of India</div>
        <a href="tel:1930" className="btn btn-full" style={{ background: 'white', color: 'var(--color-navy)', textDecoration: 'none', fontWeight: 700 }}>
          <Phone size={18} /> Call 1930 Now
        </a>
      </div>

      {/* Trusted contacts link */}
      <Link to="/trusted-contacts" className="btn btn-secondary btn-full" style={{ marginBottom: '1rem', textDecoration: 'none' }}>
        Contact a Trusted Person
      </Link>

      {/* Helplines link */}
      <Link to="/helplines" className="btn btn-ghost btn-full" style={{ textDecoration: 'none' }}>
        {t('officialHelplines') as string}
      </Link>

      {/* Important notice */}
      <div className="alert alert-warning" style={{ marginTop: '1.5rem' }}>
        <div>
          <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>Important</div>
          <div style={{ fontSize: '0.9rem' }}>
            The helpline numbers above are verified official contacts. Never call a number that was sent to you in a suspicious message.
          </div>
        </div>
      </div>
    </div>
  );
}
