import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  AlertTriangle,
  FileText,
  Volume2,
  Users,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import api from '../lib/api';
import { useLang } from '../context/LangContext';
import { useCall } from '../context/CallContext';
import ComplaintModal from '../components/ComplaintModal';
import RiskBadge from '../components/RiskBadge';

interface Indicator {
  type: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  evidence: string;
  whyItMatters: string;
  whatToDo: string;
}

const DEMO_SCENARIOS = [
  {
    id: 'digital_arrest',
    title: '🚔 Fake Police "Digital Arrest"',
    caller: '+91 99881 22334 (Spoofed Police ID)',
    category: 'DIGITAL_ARREST',
    text: 'This is DCP Sanjay from Mumbai Police Crime Branch. A package containing banned substances was confiscated with your Aadhaar number. A non-bailable warrant is issued. You are placed under digital arrest right now. Keep your camera on and transfer 50,000 rupees security deposit to avoid immediate police arrival.',
    advice: 'Hang up immediately! "Digital arrest" does not exist in Indian law. Police never demand money or conduct trials on phone.',
  },
  {
    id: 'bank_kyc',
    title: '🏦 Bank Account Freeze & OTP',
    caller: '+91 88001 55667',
    category: 'BANK_IMPERSONATION',
    text: 'Dear customer, this is SBI customer verification cell. Your savings account is blocked due to non-updated KYC. To reactivate immediately, share the 6-digit one-time password OTP that was just sent to your mobile.',
    advice: 'Never share OTP with anyone. Bank staff will NEVER ask for an OTP or PIN over call.',
  },
  {
    id: 'electricity',
    title: '⚡ Electricity Cutoff Tonight',
    caller: '+91 77123 98450',
    category: 'ELECTRICITY_BILL_THREAT',
    text: 'Urgent notice from the State Electricity Board. Your last month electricity bill payment was rejected. Power supply will be disconnected tonight at 9 PM. Call this officer immediately and pay bill on UPI to avoid disconnection.',
    advice: 'Electricity boards do not disconnect power overnight or ask for personal UPI transfers on call.',
  },
  {
    id: 'fedex_customs',
    title: '📦 FedEx / Customs Courier Scam',
    caller: '+91 91234 56789',
    category: 'COURIER_CUSTOMS_SCAM',
    text: 'This is FedEx automated notification. Your international parcel to Taiwan has been seized at customs because it contains illegal medicines and credit cards. Press 1 to speak with customs investigation officer.',
    advice: 'Scammers use automated voice calls to panic people into transferring clearance fees.',
  },
  {
    id: 'remote_app',
    title: '📱 AnyDesk / Remote Control Scam',
    caller: '+91 94567 12300',
    category: 'REMOTE_ACCESS_SCAM',
    text: 'Hello sir, calling from bank technical support. We noticed unauthorized login attempts. To secure your mobile, please install the QuickSupport / AnyDesk application from Play Store and give me the 9 digit code.',
    advice: 'Never install remote-access apps requested on call. They allow scammers to see your screen and steal OTPs.',
  },
];

export default function CallShieldPage() {
  const { lang, t } = useLang();
  const { startCall } = useCall();
  const [isListening, setIsListening] = useState(false);
  const [callerNumber, setCallerNumber] = useState('');
  const [transcript, setTranscript] = useState('');
  const [riskScore, setRiskScore] = useState<number | null>(null);
  const [riskLevel, setRiskLevel] = useState<'LOW' | 'CAUTION' | 'HIGH' | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [callGuidance, setCallGuidance] = useState('');
  const [isComplaintModalOpen, setIsComplaintModalOpen] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [myComplaints, setMyComplaints] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [detectionMode, setDetectionMode] = useState<'HYBRID_AI' | 'RULE_FALLBACK' | null>(null);
  const recognitionRef = useRef<any>(null);

  const fetchMyComplaints = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await api.get('/api/reports/my');
      if (res.data?.reports) {
        setMyComplaints(res.data.reports);
      }
    } catch (e) {
      console.warn('Could not load complaints history:', e);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get('/api/reports/my')
      .then((res) => {
        if (active && res.data?.reports) {
          setMyComplaints(res.data.reports);
        }
      })
      .catch((e) => console.warn('Could not load complaints history:', e));
    return () => {
      active = false;
    };
  }, []);

  // Web Speech API for live transcription
  const toggleListening = () => {
    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore stop error
        }
        recognitionRef.current = null;
      }
      setIsListening(false);
    } else {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        alert(
          'Speech recognition is not supported in this browser. Please use Chrome/Edge or test with the scenario buttons below.'
        );
        return;
      }

      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = lang === 'te' ? 'te-IN' : 'en-IN';

        recognition.onstart = () => setIsListening(true);
        recognition.onresult = (event: any) => {
          let text = '';
          for (let i = 0; i < event.results.length; i++) {
            text += event.results[i][0].transcript + ' ';
          }
          const updated = text.trim();
          setTranscript(updated);
          evaluateTranscript(updated);
        };
        recognition.onerror = (e: any) => {
          console.warn('Speech error:', e.error);
          if (e.error === 'not-allowed') {
            alert('Please enable microphone access in your browser settings.');
            setIsListening(false);
          }
        };
        recognition.onend = () => {
          if (isListening && recognitionRef.current) {
            try {
              recognition.start();
            } catch {
              // ignore restart collision
            }
          }
        };

        recognition.start();
        recognitionRef.current = recognition;
        setIsListening(true);
      } catch (err) {
        console.error('Speech recognition error:', err);
        setIsListening(false);
      }
    }
  };

  // Evaluate transcript through backend API
  const evaluateTranscript = async (text: string, number?: string) => {
    if (!text.trim()) return;
    try {
      const res = await api.post('/api/analyze/call', {
        text,
        callerNumber: number || callerNumber || undefined,
        language: lang,
        storeHistory: true,
      });

      const data = res.data;
      setRiskScore(data.riskScore);
      setRiskLevel(data.riskLevel);
      setCategory(data.category);
      setIndicators(data.indicators || []);
      setCallGuidance(data.callGuidance || '');
      setDetectionMode(data.detectionMode || null);
    } catch (e) {
      console.error('Call analysis failed:', e);
    }
  };

  const handleSelectScenario = (scen: (typeof DEMO_SCENARIOS)[0]) => {
    setActiveScenarioId(scen.id);
    setCallerNumber(scen.caller);
    setTranscript(scen.text);
    evaluateTranscript(scen.text, scen.caller);
  };

  const handleSpeakAudio = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      if (isPlayingAudio) {
        setIsPlayingAudio(false);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-IN';
      utterance.rate = 0.95;
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);
      setIsPlayingAudio(true);
      window.speechSynthesis.speak(utterance);
    } else {
      alert('Text-to-speech is not supported in this browser.');
    }
  };

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', padding: '1.5rem 1rem 4rem' }}>
      {/* Page Header */}
      <div style={{ marginBottom: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              backgroundColor: '#ede9fe',
              color: '#7c3aed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Phone size={26} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800, color: '#1e293b' }}>
              {t('callShieldTitle')}
            </h1>
            <p style={{ margin: '0.2rem 0 0', color: '#64748b', fontSize: '0.95rem' }}>
              {t('callShieldSubtitle')}
            </p>
          </div>
        </div>
      </div>

      {/* ── FLAGSHIP: DIRECT IN-CALL DIALER TRIGGER ───────────────────────── */}
      <div
        style={{
          background: 'linear-gradient(135deg, #090d16 0%, #1e1b4b 100%)',
          borderRadius: '1.25rem',
          padding: '1.15rem 1.25rem',
          color: '#ffffff',
          marginBottom: '1.75rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          border: '1px solid rgba(99, 102, 241, 0.4)',
          boxShadow: '0 10px 25px -5px rgba(30, 27, 75, 0.4)',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              backgroundColor: '#4338ca',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Smartphone size={24} color="#ffffff" />
          </div>
          <div>
            <strong style={{ fontSize: '1rem', display: 'block', color: '#f8fafc' }}>
              📲 Monitor Directly on the Phone Call Screen
            </strong>
            <span style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
              Want to experience monitoring directly within an active call dialer with the integrated ScamSathi Shield?
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => startCall()}
          style={{
            backgroundColor: '#6366f1',
            color: '#ffffff',
            border: 'none',
            padding: '0.65rem 1.15rem',
            borderRadius: '0.65rem',
            fontWeight: 700,
            fontSize: '0.875rem',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(99, 102, 241, 0.4)',
          }}
        >
          Open In-Call Dialer
        </button>
      </div>

      {/* Main Grid: Left Monitor, Right Live Assessment */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {/* Left Column: Live Call Monitor */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Active Call Monitoring Box */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '1rem',
              border: `2px solid ${isListening ? '#ef4444' : '#e2e8f0'}`,
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
              padding: '1.5rem',
              textAlign: 'center',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {isListening && (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: '4px',
                  background: 'linear-gradient(90deg, #ef4444, #f59e0b, #ef4444)',
                  animation: 'pulse 1.5s infinite',
                }}
              />
            )}

            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                backgroundColor: isListening ? '#fee2e2' : '#f1f5f9',
                color: isListening ? '#dc2626' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1rem',
                transition: 'all 0.3s ease',
                boxShadow: isListening ? '0 0 25px rgba(239, 68, 68, 0.4)' : 'none',
              }}
            >
              {isListening ? <Mic size={36} /> : <MicOff size={36} />}
            </div>

            <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.2rem', fontWeight: 700, color: '#0f172a' }}>
              {isListening ? t('monitoringActive') : t('monitoringIdle')}
            </h3>

            <p style={{ margin: '0 0 1.25rem', fontSize: '0.85rem', color: '#64748b' }}>
              {isListening ? t('listeningPrompt') : t('micPermissionNotice')}
            </p>

            <button
              type="button"
              onClick={toggleListening}
              style={{
                width: '100%',
                padding: '0.85rem 1.25rem',
                borderRadius: '0.75rem',
                border: 'none',
                backgroundColor: isListening ? '#dc2626' : '#7c3aed',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '1rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
              }}
            >
              {isListening ? (
                <>
                  <PhoneOff size={20} />
                  {t('stopMonitoringCall')}
                </>
              ) : (
                <>
                  <Phone size={20} />
                  {t('startMonitoringCall')}
                </>
              )}
            </button>
          </div>

          {/* Caller Details & Live Speech Box */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '1rem',
              border: '1px solid #e2e8f0',
              padding: '1.25rem',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
            }}
          >
            <div style={{ marginBottom: '1rem' }}>
              <label
                htmlFor="page-caller-input"
                style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}
              >
                {t('callerNumberLabel')}
              </label>
              <input
                id="page-caller-input"
                type="tel"
                value={callerNumber}
                onChange={(e) => setCallerNumber(e.target.value)}
                placeholder={t('callerNumberPlaceholder')}
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.5rem',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.9rem',
                }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label
                  htmlFor="page-transcript-box"
                  style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}
                >
                  {t('speechDetected')}
                </label>
                {transcript && (
                  <button
                    type="button"
                    onClick={() => {
                      setTranscript('');
                      setRiskScore(null);
                      setRiskLevel(null);
                      setIndicators([]);
                    }}
                    style={{ background: 'none', border: 'none', fontSize: '0.75rem', color: '#64748b', cursor: 'pointer' }}
                  >
                    Clear
                  </button>
                )}
              </div>

              <textarea
                id="page-transcript-box"
                rows={4}
                value={transcript}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  evaluateTranscript(e.target.value);
                }}
                placeholder="Spoken words from the caller will appear here live, or you can paste conversation snippets..."
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.875rem',
                  lineHeight: 1.45,
                  resize: 'vertical',
                }}
              />
            </div>
          </div>

          {/* Simulated Scam Call Scenarios (Interactive Testing) */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '1rem',
              border: '1px solid #e2e8f0',
              padding: '1.25rem',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem', fontSize: '1rem', fontWeight: 700, color: '#1e293b' }}>
              💡 {t('simulatedCallNotice')}
            </h3>
            <p style={{ margin: '0 0 0.75rem', fontSize: '0.8rem', color: '#64748b' }}>
              Click any scenario to see instant detection, voice playback, and filing a formal complaint:
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {DEMO_SCENARIOS.map((scen) => (
                <div
                  key={scen.id}
                  style={{
                    padding: '0.75rem 0.85rem',
                    borderRadius: '0.5rem',
                    border: `1.5px solid ${activeScenarioId === scen.id ? '#7c3aed' : '#e2e8f0'}`,
                    backgroundColor: activeScenarioId === scen.id ? '#f5f3ff' : '#f8fafc',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    transition: 'all 0.15s ease',
                  }}
                  onClick={() => handleSelectScenario(scen)}
                >
                  <div>
                    <strong style={{ fontSize: '0.875rem', color: '#1e293b' }}>{scen.title}</strong>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>
                      Caller: {scen.caller}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectScenario(scen);
                        handleSpeakAudio(scen.text);
                      }}
                      title="Listen to Scammer Voice"
                      style={{
                        padding: '0.4rem',
                        borderRadius: '0.375rem',
                        border: '1px solid #cbd5e1',
                        backgroundColor: '#ffffff',
                        cursor: 'pointer',
                        color: '#475569',
                      }}
                    >
                      <Volume2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Real-Time Fraud Assessment & Complaint Action */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Assessment Summary Card */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '1rem',
              border: '1px solid #e2e8f0',
              padding: '1.5rem',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
                {t('resultsTitle')}
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                {detectionMode === 'HYBRID_AI' && (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.2rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: '#ede9fe',
                      color: '#4338ca',
                    }}
                  >
                    ✨ AI + Rules Verified
                  </span>
                )}
                {riskLevel ? (
                  <RiskBadge level={riskLevel} score={riskScore || 0} />
                ) : (
                  <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Awaiting speech...</span>
                )}
              </div>
            </div>

            {/* Risk Score Progress */}
            {riskScore !== null && (
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: 600, color: '#334155' }}>{t('callRiskMeter')}</span>
                  <span style={{ fontWeight: 800, color: riskScore >= 70 ? '#dc2626' : riskScore >= 35 ? '#d97706' : '#16a34a' }}>
                    {riskScore} / 100
                  </span>
                </div>
                <div style={{ height: 8, backgroundColor: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${riskScore}%`,
                      backgroundColor: riskScore >= 70 ? '#dc2626' : riskScore >= 35 ? '#f59e0b' : '#22c55e',
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </div>
            )}

            {/* Call Guidance & Safety Directive */}
            {callGuidance ? (
              <div
                style={{
                  padding: '1rem',
                  borderRadius: '0.75rem',
                  backgroundColor: riskLevel === 'HIGH' ? '#fef2f2' : riskLevel === 'CAUTION' ? '#fffbeb' : '#f0fdf4',
                  border: `1.5px solid ${riskLevel === 'HIGH' ? '#f87171' : riskLevel === 'CAUTION' ? '#fde047' : '#86efac'}`,
                  marginBottom: '1.25rem',
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    color: riskLevel === 'HIGH' ? '#991b1b' : riskLevel === 'CAUTION' ? '#854d0e' : '#166534',
                    marginBottom: '0.35rem',
                  }}
                >
                  {riskLevel === 'HIGH' ? t('fraudDetectedAlert') : riskLevel === 'CAUTION' ? t('cautionCallAlert') : t('safeCallAlert')}
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.85rem',
                    lineHeight: 1.45,
                    color: riskLevel === 'HIGH' ? '#7f1d1d' : riskLevel === 'CAUTION' ? '#713f12' : '#14532d',
                  }}
                >
                  {callGuidance}
                </p>
              </div>
            ) : (
              <div
                style={{
                  padding: '1.25rem',
                  backgroundColor: '#f8fafc',
                  borderRadius: '0.75rem',
                  border: '1px dashed #cbd5e1',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: '0.875rem',
                  marginBottom: '1.25rem',
                }}
              >
                {t('noSpeechYet')}
              </div>
            )}

            {/* Action Buttons: Register Complaint, 1930, Trusted Contacts */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <button
                type="button"
                onClick={() => setIsComplaintModalOpen(true)}
                style={{
                  width: '100%',
                  padding: '0.85rem 1rem',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '0.65rem',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 4px 6px rgba(220, 38, 38, 0.25)',
                }}
              >
                <FileText size={18} />
                {t('registerComplaintBtn')}
              </button>

              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <a
                  href="tel:1930"
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    padding: '0.75rem',
                    backgroundColor: '#fee2e2',
                    color: '#991b1b',
                    borderRadius: '0.5rem',
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '0.875rem',
                    border: '1px solid #fecaca',
                  }}
                >
                  <Phone size={16} />
                  Call 1930 Helpline
                </a>
                <a
                  href="/trusted-contacts"
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    padding: '0.75rem',
                    backgroundColor: '#f1f5f9',
                    color: '#334155',
                    borderRadius: '0.5rem',
                    textDecoration: 'none',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                    border: '1px solid #cbd5e1',
                  }}
                >
                  <Users size={16} />
                  Alert Family
                </a>
              </div>
            </div>
          </div>

          {/* Detected Indicators List */}
          {indicators.length > 0 && (
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '1rem',
                border: '1px solid #e2e8f0',
                padding: '1.25rem',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
              }}
            >
              <h3 style={{ margin: '0 0 0.85rem', fontSize: '1rem', fontWeight: 700, color: '#1e293b' }}>
                {t('detectedIndicators')} ({indicators.length})
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {indicators.map((ind, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '0.85rem',
                      borderRadius: '0.5rem',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#f8fafc',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <AlertTriangle size={16} color={ind.severity === 'HIGH' ? '#dc2626' : '#d97706'} />
                      <strong style={{ fontSize: '0.85rem', color: '#0f172a' }}>
                        {ind.type.replace(/_/g, ' ')}
                      </strong>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '0.35rem' }}>
                      <strong>{t('whyItMatters')}:</strong> {ind.whyItMatters}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#166534', fontWeight: 600 }}>
                      <strong>{t('whatToDo')}:</strong> {ind.whatToDo}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Registered Complaints History */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '1rem',
              border: '1px solid #e2e8f0',
              padding: '1.25rem',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#1e293b' }}>
                📋 Your Registered Cyber Complaints
              </h3>
              <button
                type="button"
                onClick={fetchMyComplaints}
                style={{ background: 'none', border: 'none', color: '#7c3aed', cursor: 'pointer', padding: '0.25rem' }}
                title="Refresh Complaints"
              >
                <RefreshCw size={15} style={{ animation: loadingHistory ? 'spin 1s linear infinite' : 'none' }} />
              </button>
            </div>

            {myComplaints.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8' }}>
                No complaints filed yet. If you encounter a suspicious call, click "Register Fraud Complaint" above.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {myComplaints.slice(0, 5).map((comp) => (
                  <div
                    key={comp.id}
                    style={{
                      padding: '0.65rem 0.75rem',
                      borderRadius: '0.5rem',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      fontSize: '0.8rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ color: '#0f172a', fontFamily: 'monospace' }}>
                        {comp.complaintRef}
                      </strong>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          backgroundColor: '#dcfce7',
                          color: '#15803d',
                          padding: '0.15rem 0.4rem',
                          borderRadius: '0.25rem',
                        }}
                      >
                        {comp.status}
                      </span>
                    </div>
                    <div style={{ color: '#64748b', fontSize: '0.75rem', marginTop: '0.2rem' }}>
                      {comp.category} • {new Date(comp.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Complaint Registration Modal */}
      <ComplaintModal
        isOpen={isComplaintModalOpen}
        onClose={() => {
          setIsComplaintModalOpen(false);
          fetchMyComplaints();
        }}
        initialCategory={category || 'DIGITAL_ARREST'}
        initialCallerNumber={callerNumber}
        transcript={transcript}
        evidenceSummary={indicators.map((ind) => `${ind.type}: ${ind.whyItMatters}`).join('; ')}
        riskScore={riskScore || 0}
      />
    </div>
  );
}
