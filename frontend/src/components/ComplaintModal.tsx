import { useState } from 'react';
import { AlertTriangle, CheckCircle, Copy, Phone, ShieldAlert, X } from 'lucide-react';
import api from '../lib/api';
import { useLang } from '../context/LangContext';

interface ComplaintModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCategory?: string;
  initialCallerNumber?: string;
  transcript?: string;
  evidenceSummary?: string;
  riskScore?: number;
}

const CATEGORIES = [
  { value: 'DIGITAL_ARREST', labelEn: 'Digital Arrest / Fake Police/CBI Call', labelTe: 'డిజిటల్ అరెస్ట్ / నకిలీ పోలీస్ కాల్' },
  { value: 'BANK_IMPERSONATION', labelEn: 'Bank / KYC / Account Freeze Threat', labelTe: 'బ్యాంక్ / కేవైసీ / ఖాతా బ్లాక్ బెదిరింపు' },
  { value: 'OTP_FRAUD', labelEn: 'OTP / NetBanking Password Demand', labelTe: 'ఓటీపీ / పాస్‌వర్డ్ అడగడం' },
  { value: 'ELECTRICITY_BILL_THREAT', labelEn: 'Electricity Disconnection Threat', labelTe: 'విద్యుత్ కనెక్షన్ కట్ బెదిరింపు' },
  { value: 'COURIER_CUSTOMS_SCAM', labelEn: 'FedEx / Customs Illegal Parcel Scam', labelTe: 'కొరియర్ / కస్టమ్స్ చట్టవిరుద్ధ పార్సిల్ మోసం' },
  { value: 'REMOTE_ACCESS_SCAM', labelEn: 'AnyDesk / TeamViewer App Install Scam', labelTe: 'యాప్ ఇన్‌స్టాల్ / స్క్రీన్ షేర్ మోసం' },
  { value: 'LOTTERY_REWARD_SCAM', labelEn: 'Lottery / Cashback / Prize Money Scam', labelTe: 'లాటరీ / బహుమతి డబ్బు మోసం' },
  { value: 'OTHER_CALL_FRAUD', labelEn: 'Other Suspicious Scam Call', labelTe: 'ఇతర అనుమానాస్పద కాల్' },
];

export default function ComplaintModal(props: ComplaintModalProps) {
  if (!props.isOpen) return null;
  return <ComplaintModalContent {...props} />;
}

function ComplaintModalContent({
  onClose,
  initialCategory,
  initialCallerNumber = '',
  transcript = '',
  evidenceSummary = '',
  riskScore = 0,
}: ComplaintModalProps) {
  const { lang, t } = useLang();
  const [callerNumber, setCallerNumber] = useState(initialCallerNumber || '');
  const [category, setCategory] = useState(initialCategory || 'BANK_IMPERSONATION');
  const [description, setDescription] = useState(() =>
    [
      evidenceSummary ? `Detected Signals: ${evidenceSummary}` : '',
      transcript ? `Call snippet: "${transcript.slice(0, 300)}..."` : '',
    ]
      .filter(Boolean)
      .join('\n')
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [complaintReceipt, setComplaintReceipt] = useState<{
    complaintRef: string;
    reportId: string;
    category: string;
    status: string;
    createdAt: string;
    instructions: string[];
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await api.post('/api/reports', {
        category,
        callerNumber: callerNumber.trim() || undefined,
        description: description.trim() || 'Suspicious fraud call reported by user',
        evidenceSummary,
        transcript,
        language: lang,
      });

      setComplaintReceipt(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to register complaint. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyReceipt = () => {
    if (!complaintReceipt) return;
    const text = `--- SCAMSATHI AI CYBER FRAUD COMPLAINT DOSSIER ---
Complaint Ref: ${complaintReceipt.complaintRef}
Status: ${complaintReceipt.status}
Category: ${complaintReceipt.category}
Date & Time: ${new Date(complaintReceipt.createdAt).toLocaleString()}
Reported Caller: ${callerNumber || 'Unknown/Hidden'}
Incident Summary:
${description || 'Reported via Live Call Shield'}
---------------------------------------------------
Reported via ScamSathi AI (www.scamsathi.in)
Emergency Cybercrime Helpline: 1930 / cybercrime.gov.in`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="complaint-modal-title"
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '1.25rem',
          maxWidth: '560px',
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          border: '1px solid #e2e8f0',
          position: 'relative',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)',
            borderTopLeftRadius: '1.25rem',
            borderTopRightRadius: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldAlert size={22} />
            </div>
            <div>
              <h2
                id="complaint-modal-title"
                style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#991b1b' }}
              >
                {complaintReceipt ? t('complaintSuccessTitle') : t('complaintModalTitle')}
              </h2>
              <span style={{ fontSize: '0.8rem', color: '#7f1d1d' }}>
                ScamSathi Incident Safety Registry & 1930 Cyber Assist
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#64748b',
              padding: '0.25rem',
              borderRadius: '0.375rem',
            }}
            aria-label="Close dialog"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '1.5rem' }}>
          {complaintReceipt ? (
            /* Success Receipt View */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div
                style={{
                  backgroundColor: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '0.75rem',
                  padding: '1.25rem',
                  textAlign: 'center',
                }}
              >
                <CheckCircle size={44} color="#16a34a" style={{ margin: '0 auto 0.5rem' }} />
                <h3 style={{ margin: 0, color: '#166534', fontSize: '1.1rem' }}>
                  {t('complaintSuccessTitle')}
                </h3>
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.875rem', color: '#15803d' }}>
                  {t('complaintRefLabel')}:
                </p>
                <div
                  style={{
                    fontSize: '1.35rem',
                    fontWeight: 800,
                    letterSpacing: '0.05em',
                    color: '#0f172a',
                    fontFamily: 'monospace',
                    backgroundColor: '#ffffff',
                    display: 'inline-block',
                    padding: '0.4rem 1rem',
                    borderRadius: '0.5rem',
                    marginTop: '0.5rem',
                    border: '1px dashed #22c55e',
                  }}
                >
                  {complaintReceipt.complaintRef}
                </div>
              </div>

              <div style={{ fontSize: '0.9rem', color: '#334155' }}>
                <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.95rem', fontWeight: 600 }}>
                  {t('complaintInstructions')}
                </h4>
                <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <li>
                    <strong>Call 1930 immediately:</strong> If any money was transferred, dial the National Cyber Fraud helpline 1930 right away to initiate a bank freeze.
                  </li>
                  <li>
                    <strong>Reference Saved:</strong> Your complaint dossier has been saved to your ScamSathi account history and shared to anonymized threat logs.
                  </li>
                  <li>
                    <strong>Block Caller:</strong> Block this caller on your phone dialer and report as spam.
                  </li>
                </ul>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleCopyReceipt}
                  className="btn btn-secondary"
                  style={{ flex: '1 1 180px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                >
                  <Copy size={16} />
                  {copied ? t('copiedComplaint') : t('copyComplaintDetails')}
                </button>
                <a
                  href="tel:1930"
                  className="btn btn-primary"
                  style={{
                    flex: '1 1 180px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    backgroundColor: '#dc2626',
                    borderColor: '#dc2626',
                    textDecoration: 'none',
                    color: '#ffffff',
                  }}
                >
                  <Phone size={16} /> Call 1930 Helpline
                </a>
              </div>

              <div style={{ textAlign: 'center', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          ) : (
            /* Complaint Submission Form */
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <p style={{ margin: 0, fontSize: '0.875rem', color: '#475569', lineHeight: 1.5 }}>
                {t('complaintModalDesc')}
              </p>

              {riskScore > 0 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.6rem 0.85rem',
                    backgroundColor: riskScore >= 60 ? '#fef2f2' : '#fffbeb',
                    border: `1px solid ${riskScore >= 60 ? '#fecaca' : '#fef08a'}`,
                    borderRadius: '0.5rem',
                    fontSize: '0.85rem',
                    color: riskScore >= 60 ? '#991b1b' : '#854d0e',
                  }}
                >
                  <AlertTriangle size={18} />
                  <span>
                    <strong>Risk Detected: {riskScore}/100</strong> — Automated fraud markers recorded.
                  </span>
                </div>
              )}

              {error && (
                <div
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1px solid #f87171',
                    color: '#b91c1c',
                    padding: '0.75rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.85rem',
                  }}
                >
                  {error}
                </div>
              )}

              {/* Caller phone number */}
              <div>
                <label
                  htmlFor="caller-number-input"
                  style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#1e293b', marginBottom: '0.35rem' }}
                >
                  {t('callerNumberLabel')}
                </label>
                <input
                  id="caller-number-input"
                  type="tel"
                  className="input-field"
                  value={callerNumber}
                  onChange={(e) => setCallerNumber(e.target.value)}
                  placeholder={t('callerNumberPlaceholder')}
                  style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1' }}
                />
              </div>

              {/* Category */}
              <div>
                <label
                  htmlFor="scam-category-select"
                  style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#1e293b', marginBottom: '0.35rem' }}
                >
                  {t('incidentCategoryLabel')}
                </label>
                <select
                  id="scam-category-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.5rem',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    fontSize: '0.9rem',
                    color: '#0f172a',
                  }}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {lang === 'te' ? c.labelTe : c.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              {/* Description / Evidence Notes */}
              <div>
                <label
                  htmlFor="complaint-desc-input"
                  style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#1e293b', marginBottom: '0.35rem' }}
                >
                  {t('incidentDescriptionLabel')}
                </label>
                <textarea
                  id="complaint-desc-input"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what the caller said or demanded (e.g. threatened arrest, asked for OTP, said electricity bill unpaid)..."
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.5rem',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.875rem',
                    lineHeight: 1.4,
                    resize: 'vertical',
                  }}
                />
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn btn-secondary"
                  disabled={loading}
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={loading}
                  style={{
                    backgroundColor: '#dc2626',
                    borderColor: '#dc2626',
                    color: '#ffffff',
                    fontWeight: 600,
                  }}
                >
                  {loading ? t('submittingComplaint') : t('submitComplaint')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
