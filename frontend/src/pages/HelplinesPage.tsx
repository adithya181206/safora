import { Phone, ExternalLink } from 'lucide-react';
import { useLang } from '../context/LangContext';

const HELPLINES = [
  { name: 'National Cybercrime Helpline', number: '1930', desc: '24×7 · Government of India · Report online fraud', important: true },
  { name: 'National Consumer Helpline', number: '1800-11-4000', desc: 'Toll-free · Consumer complaints & fraud', important: false },
  { name: 'RBI Helpline', number: '14440', desc: 'Reserve Bank of India banking queries', important: false },
  { name: 'SBI Customer Care', number: '1800-11-2211', desc: 'State Bank of India · Toll-free', important: false },
  { name: 'HDFC Bank 24×7', number: '1800-202-6161', desc: 'Toll-free', important: false },
  { name: 'ICICI Bank Care', number: '1800-1080', desc: 'Toll-free · 24×7', important: false },
  { name: 'Axis Bank Care', number: '1800-103-5577', desc: 'Toll-free', important: false },
  { name: 'Kotak Mahindra Bank', number: '1860-266-2666', desc: 'Customer helpline', important: false },
  { name: 'TRAI DND / Spam', number: '1909', desc: 'Register for Do Not Disturb · Stop spam calls', important: false },
  { name: 'Women Helpline', number: '181', desc: 'National Women Helpline · 24×7', important: false },
  { name: 'Police Emergency', number: '100', desc: 'All India police emergency', important: false },
  { name: 'PM Kisan Helpline', number: '155261', desc: 'For farmers — frequently impersonated by scammers', important: false },
];

export default function HelplinesPage() {
  const { t, lang } = useLang();

  return (
    <div className="page">
      <div className="page-header">
        <Phone size={28} color="var(--color-navy)" />
        <div>
          <h1>{t('helplinesTitle')}</h1>
          <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem' }}>{t('helplinesDesc')}</p>
        </div>
      </div>

      <div className="alert alert-warning" style={{ marginBottom: '1.25rem' }}>
        <div>
          <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>Important Safety Rule</div>
          <div style={{ fontSize: '0.9rem' }}>
            Only call numbers listed here. Never call a number that arrived in a suspicious message — those are scammers pretending to be helplines.
          </div>
        </div>
      </div>

      <div className="stack">
        {HELPLINES.map((h) => (
          <div key={h.number} className="helpline-card" style={h.important ? { border: '2px solid var(--color-navy)', background: 'var(--color-sky-light)' } : {}}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, marginBottom: '0.125rem' }}>{h.name}</div>
              <div className="helpline-number" style={h.important ? { color: 'var(--color-navy)' } : {}}>{h.number}</div>
              <div className="text-muted text-small">{h.desc}</div>
            </div>
            <a href={`tel:${h.number.replace(/[^0-9]/g, '')}`}
              className="btn btn-primary btn-sm"
              style={{ textDecoration: 'none', flexShrink: 0 }}
              aria-label={`Call ${h.name} at ${h.number}`}>
              <Phone size={16} />
              {lang === 'te' ? 'కాల్' : 'Call'}
            </a>
          </div>
        ))}
      </div>

      {/* Cybercrime portal */}
      <div className="card" style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>🌐</div>
        <h3 style={{ marginBottom: '0.375rem' }}>Report Online at</h3>
        <p className="text-muted text-small" style={{ marginBottom: '0.75rem' }}>cybercrime.gov.in — Official Government of India portal</p>
        <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ textDecoration: 'none' }}>
          <ExternalLink size={16} /> cybercrime.gov.in
        </a>
      </div>

      <div className="text-muted text-small" style={{ textAlign: 'center', marginTop: '1rem' }}>
        {t('lastReviewed')}
      </div>
    </div>
  );
}
