import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

interface Indicator {
  type: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  evidence: string;
  whyItMatters: string;
  whatToDo: string;
}

const LABELS: Record<string, string> = {
  OTP_REQUEST: 'OTP Request',
  PIN_PASSWORD_REQUEST: 'PIN / Password Request',
  REMOTE_ACCESS_REQUEST: 'Remote Access Request',
  SUSPICIOUS_URL: 'Suspicious Link',
  FINANCIAL_PAYMENT_REQUEST: 'Payment Request',
  URGENCY_THREAT: 'Urgency / Threat',
  IMPERSONATION: 'Impersonation',
  PRIZE_LOTTERY_GUARANTEED_RETURN: 'Prize / Lottery Claim',
  KYC_REQUEST: 'KYC Request',
  PERSONAL_INFO_REQUEST: 'Personal Information Request',
  JOB_SCAM: 'Job Scam Pattern',
  NO_HTTPS: 'No HTTPS Security',
  IP_LITERAL_URL: 'IP Address URL',
  EXCESSIVE_SUBDOMAINS: 'Suspicious Subdomains',
  URL_SHORTENER: 'URL Shortener',
  PUNYCODE_HOMOGLYPH: 'Look-alike Characters',
  SUSPICIOUS_KEYWORDS: 'Suspicious Keywords',
  LONG_URL: 'Unusually Long URL',
  BRAND_LOOKALIKE: 'Brand Look-alike Domain',
  MALFORMED_URL: 'Malformed URL',
};

export default function IndicatorCard({ indicator }: { indicator: Indicator }) {
  const [open, setOpen] = useState(false);
  const label = LABELS[indicator.type] || indicator.type.replace(/_/g, ' ');

  return (
    <div className={`indicator-card ${indicator.severity}`}>
      <button
        className="row-between"
        style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left' }}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={`indicator-detail-${indicator.type}`}
      >
        <div>
          <div className="indicator-title">{label}</div>
          <div className="text-small text-muted">{indicator.evidence}</div>
        </div>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {open && (
        <div id={`indicator-detail-${indicator.type}`} style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '0.25rem' }}>Why this matters</div>
            <div style={{ fontSize: '0.9rem', lineHeight: 1.6 }}>{indicator.whyItMatters}</div>
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '0.25rem' }}>What to do</div>
            <div style={{ fontSize: '0.9rem', lineHeight: 1.6 }}>{indicator.whatToDo}</div>
          </div>
        </div>
      )}
    </div>
  );
}
