import { useState, useRef, useMemo } from 'react';
import {
  Phone,
  Mic,
  MicOff,
  ShieldAlert,
  AlertTriangle,
  FileText,
  PhoneCall,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import api from '../lib/api';
import { useLang } from '../context/LangContext';
import ComplaintModal from './ComplaintModal';

import { evaluateLiveSpeech } from '../utils/liveCallDetector';

const SIMULATED_CALLS = [
  {
    title: '🚔 Fake Police Digital Arrest',
    category: 'DIGITAL_ARREST',
    callerNumber: '+91 99881 22334 (Spoofed)',
    transcript:
      'This is Senior Inspector Sharma from Mumbai Cyber Narcotics Branch. A parcel with drugs and fake passports in your name was seized at customs. You are under immediate digital arrest. Do not disconnect this call or leave your room. You must transfer funds to our reserve security account for verification.',
  },
  {
    title: '🏦 Bank Account Suspension & OTP',
    category: 'BANK_IMPERSONATION',
    callerNumber: '+91 88001 55667',
    transcript:
      'Dear customer, this is SBI Fraud Prevention Department. Your net banking access has been suspended due to unauthorized KYC attempt. To restore your bank account immediately, tell me the 6-digit OTP code sent to your phone right now.',
  },
  {
    title: '⚡ Electricity Cutoff Threat',
    category: 'ELECTRICITY_BILL_THREAT',
    callerNumber: '+91 77123 98450',
    transcript:
      'Urgent notice from Electricity Power Board. Your previous month bill update failed. Your power supply will be disconnected tonight at 9:30 PM. Call this officer immediately and pay Rs 1,450 to avoid permanent disconnection.',
  },
];

export default function LiveCallSideDrawer() {
  const { lang, t } = useLang();
  const [isOpen, setIsOpen] = useState(false);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [callerNumber, setCallerNumber] = useState('');
  const [backendRiskOverride, setBackendRiskOverride] = useState<{ score: number; category?: string } | null>(null);
  const [isComplaintModalOpen, setIsComplaintModalOpen] = useState(false);
  const [analyzingBackend, setAnalyzingBackend] = useState(false);

  const recognitionRef = useRef<any>(null);

  // Derive risk triggers and score directly from transcript (plus optional backend deep scan)
  const { detectedTriggers, riskScore, activeCategory } = useMemo(() => {
    const live = evaluateLiveSpeech(transcript);
    const finalScore = backendRiskOverride
      ? Math.max(live.riskScore, backendRiskOverride.score)
      : live.riskScore;
    const category =
      backendRiskOverride?.category || (live.triggers.length > 0 ? live.triggers[0].type : 'CALL_SCAM');

    return { detectedTriggers: live.triggers, riskScore: finalScore, activeCategory: category };
  }, [transcript, backendRiskOverride]);

  // Speech Recognition setup (Web Speech API)
  const startSpeechRecognition = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Speech recognition is not natively supported in this browser. You can still test with simulated calls or type what the caller said!');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = lang === 'te' ? 'te-IN' : 'en-IN';

      recognition.onstart = () => {
        setIsMonitoring(true);
      };

      recognition.onresult = (event: any) => {
        let currentTranscript = '';
        for (let i = 0; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript + ' ';
        }
        setTranscript(currentTranscript.trim());
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition event:', event.error);
        if (event.error === 'not-allowed') {
          alert('Microphone access was denied. Please allow microphone permissions so ScamSathi can monitor your speakerphone call.');
          setIsMonitoring(false);
        }
      };

      recognition.onend = () => {
        // Auto-restart if user still wants monitoring active
        if (isMonitoring && recognitionRef.current) {
          try {
            recognition.start();
          } catch {
            // ignore restart collision
          }
        }
      };

      recognition.start();
      recognitionRef.current = recognition;
      setIsMonitoring(true);
    } catch (err) {
      console.error('Failed to start speech recognition:', err);
      setIsMonitoring(false);
    }
  };

  const stopSpeechRecognition = () => {
    setIsMonitoring(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
  };

  const toggleMonitoring = () => {
    if (isMonitoring) {
      stopSpeechRecognition();
    } else {
      startSpeechRecognition();
    }
  };

  const loadScenario = (scenario: (typeof SIMULATED_CALLS)[0]) => {
    setCallerNumber(scenario.callerNumber);
    setBackendRiskOverride({ score: 0, category: scenario.category });
    setTranscript(scenario.transcript);
    setIsMonitoring(true);
  };

  const analyzeWithBackend = async () => {
    if (!transcript) return;
    setAnalyzingBackend(true);
    try {
      const res = await api.post('/api/analyze/call', {
        text: transcript,
        callerNumber: callerNumber || undefined,
        language: lang,
        storeHistory: true,
      });

      if (res.data) {
        setBackendRiskOverride({ score: res.data.riskScore, category: res.data.category });
      }
    } catch (err) {
      console.error('Backend call analysis error:', err);
    } finally {
      setAnalyzingBackend(false);
    }
  };

  return (
    <>
      {/* Floating Side Tab Widget (Always visible on right edge) */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="live-call-tab"
          style={{
            backgroundColor: isMonitoring ? '#dc2626' : '#7c3aed',
          }}
          title={t('suspectCallPrompt')}
          aria-label="Open Live Call Shield"
        >
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              backgroundColor: isMonitoring ? '#fef08a' : '#4ade80',
              boxShadow: isMonitoring ? '0 0 10px #fef08a' : 'none',
              animation: isMonitoring ? 'pulse 1.2s infinite' : 'none',
            }}
          />
          <Phone size={16} />
          <span>{isMonitoring ? '🔴 Call Shield Active' : '📞 Suspect Call? Monitor'}</span>
          <ChevronLeft size={16} />
        </button>
      )}

      {/* Side Drawer Panel */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            bottom: 0,
            width: 'min(440px, 94vw)',
            backgroundColor: '#ffffff',
            boxShadow: '-10px 0 35px rgba(0, 0, 0, 0.2)',
            zIndex: 9995,
            display: 'flex',
            flexDirection: 'column',
            borderLeft: '1px solid #e2e8f0',
            animation: 'slideInRight 0.25s ease-out',
          }}
          role="region"
          aria-label="Live Call Guardian Drawer"
        >
          {/* Header */}
          <div
            style={{
              padding: '1rem 1.25rem',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: isMonitoring
                ? 'linear-gradient(135deg, #7f1d1d 0%, #991b1b 100%)'
                : 'linear-gradient(135deg, #4c1d95 0%, #6d28d9 100%)',
              color: '#ffffff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  backgroundColor: 'rgba(255, 255, 255, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldAlert size={20} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
                  {t('callShieldTitle')}
                </h3>
                <span style={{ fontSize: '0.75rem', opacity: 0.9 }}>
                  {isMonitoring ? t('monitoringActive') : t('monitoringIdle')}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <button
                onClick={() => setIsOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ffffff',
                  cursor: 'pointer',
                  padding: '0.4rem',
                  borderRadius: '0.375rem',
                }}
                aria-label="Minimize Call Monitor"
              >
                <ChevronRight size={22} />
              </button>
            </div>
          </div>

          {/* Drawer Body */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.15rem',
            }}
          >
            {/* Primary Monitoring Toggle Button */}
            <div
              style={{
                backgroundColor: isMonitoring ? '#fef2f2' : '#f8fafc',
                border: `1.5px solid ${isMonitoring ? '#f87171' : '#e2e8f0'}`,
                borderRadius: '0.85rem',
                padding: '1rem',
                textAlign: 'center',
              }}
            >
              <button
                type="button"
                onClick={toggleMonitoring}
                style={{
                  width: '100%',
                  padding: '0.85rem 1rem',
                  borderRadius: '0.75rem',
                  border: 'none',
                  backgroundColor: isMonitoring ? '#dc2626' : '#7c3aed',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.65rem',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.12)',
                  transition: 'all 0.2s ease',
                }}
              >
                {isMonitoring ? (
                  <>
                    <MicOff size={20} />
                    {t('stopMonitoringCall')}
                  </>
                ) : (
                  <>
                    <Mic size={20} />
                    {t('startMonitoringCall')}
                  </>
                )}
              </button>

              <p style={{ margin: '0.65rem 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                {isMonitoring ? t('listeningPrompt') : t('micPermissionNotice')}
              </p>
            </div>

            {/* Live Risk Meter */}
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '0.75rem',
                padding: '0.9rem 1rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                  {t('callRiskMeter')}
                </span>
                <span
                  style={{
                    fontSize: '0.85rem',
                    fontWeight: 800,
                    color: riskScore >= 70 ? '#dc2626' : riskScore >= 35 ? '#d97706' : '#16a34a',
                  }}
                >
                  {riskScore >= 70 ? '🚨 HIGH FRAUD RISK' : riskScore >= 35 ? '⚠️ CAUTION' : '✅ SAFE'} ({riskScore}/100)
                </span>
              </div>

              {/* Progress bar */}
              <div
                style={{
                  height: '8px',
                  width: '100%',
                  backgroundColor: '#e2e8f0',
                  borderRadius: '999px',
                  overflow: 'hidden',
                }}
              >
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

            {/* Instant Fraud Alert & Protective Suggestions Banner */}
            {riskScore >= 70 ? (
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '2px solid #ef4444',
                  borderRadius: '0.75rem',
                  padding: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#991b1b' }}>
                  <ShieldAlert size={22} color="#dc2626" />
                  <strong style={{ fontSize: '0.95rem' }}>{t('fraudDetectedAlert')}</strong>
                </div>

                <div style={{ fontSize: '0.825rem', color: '#7f1d1d', lineHeight: 1.45 }}>
                  {detectedTriggers.map((trig, idx) => (
                    <div key={idx} style={{ marginBottom: '0.35rem' }}>
                      • <strong>{trig.type.replace('_', ' ')}:</strong> {trig.warning}
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    backgroundColor: '#fee2e2',
                    padding: '0.65rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.8rem',
                    color: '#991b1b',
                    fontWeight: 600,
                  }}
                >
                  👉 <strong>Action Required:</strong> Disconnect immediately. Do not speak with caller. File a complaint below.
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                  <button
                    type="button"
                    onClick={() => setIsComplaintModalOpen(true)}
                    style={{
                      flex: 1,
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                      border: 'none',
                      padding: '0.65rem',
                      borderRadius: '0.5rem',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <FileText size={16} />
                    {t('registerComplaintBtn')}
                  </button>
                  <a
                    href="tel:1930"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.35rem',
                      backgroundColor: '#991b1b',
                      color: '#ffffff',
                      textDecoration: 'none',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '0.5rem',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                    }}
                  >
                    <PhoneCall size={16} /> 1930
                  </a>
                </div>
              </div>
            ) : riskScore >= 35 ? (
              <div
                style={{
                  backgroundColor: '#fffbeb',
                  border: '1px solid #fef08a',
                  borderRadius: '0.75rem',
                  padding: '0.85rem',
                  fontSize: '0.85rem',
                  color: '#854d0e',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                  <AlertTriangle size={18} />
                  <span>{t('cautionCallAlert')}</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.8rem', lineHeight: 1.4 }}>
                  Caller is using urgency or sensitive terms. Do not confirm personal details or click any SMS links.
                </p>
                <button
                  type="button"
                  onClick={() => setIsComplaintModalOpen(true)}
                  style={{
                    marginTop: '0.5rem',
                    background: 'none',
                    border: '1px solid #d97706',
                    color: '#92400e',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '0.375rem',
                    fontSize: '0.775rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {t('registerComplaintBtn')}
                </button>
              </div>
            ) : null}

            {/* Caller Number (Editable) */}
            <div>
              <label
                htmlFor="drawer-caller-num"
                style={{ display: 'block', fontSize: '0.775rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem' }}
              >
                {t('callerNumberLabel')}
              </label>
              <input
                id="drawer-caller-num"
                type="tel"
                value={callerNumber}
                onChange={(e) => setCallerNumber(e.target.value)}
                placeholder={t('callerNumberPlaceholder')}
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '0.5rem',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            {/* Live Spoken Transcript */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>
                  {t('speechDetected')}
                </span>
                {transcript && (
                  <button
                    type="button"
                    onClick={() => {
                      setTranscript('');
                      setBackendRiskOverride(null);
                    }}
                    style={{ background: 'none', border: 'none', fontSize: '0.75rem', color: '#64748b', cursor: 'pointer' }}
                  >
                    Clear
                  </button>
                )}
              </div>

              <div
                style={{
                  minHeight: '85px',
                  maxHeight: '140px',
                  overflowY: 'auto',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '0.5rem',
                  padding: '0.65rem',
                  fontSize: '0.825rem',
                  color: transcript ? '#0f172a' : '#94a3b8',
                  lineHeight: 1.45,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {transcript || t('noSpeechYet')}
              </div>

              {transcript && (
                <div style={{ marginTop: '0.4rem', display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={analyzeWithBackend}
                    disabled={analyzingBackend}
                    style={{
                      flex: 1,
                      padding: '0.45rem',
                      borderRadius: '0.375rem',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: '#334155',
                      cursor: 'pointer',
                    }}
                  >
                    {analyzingBackend ? 'Analyzing...' : 'Deep Scan with Rule Engine'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsComplaintModalOpen(true)}
                    style={{
                      padding: '0.45rem 0.75rem',
                      borderRadius: '0.375rem',
                      border: 'none',
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Report
                  </button>
                </div>
              )}
            </div>

            {/* Realistic Scam Call Test Scenarios */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.4rem' }}>
                <Sparkles size={14} color="#7c3aed" />
                <span style={{ fontSize: '0.775rem', fontWeight: 700, color: '#6d28d9' }}>
                  {t('simulatedCallNotice')}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {SIMULATED_CALLS.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => loadScenario(s)}
                    style={{
                      textAlign: 'left',
                      padding: '0.55rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#ffffff',
                      cursor: 'pointer',
                      fontSize: '0.8rem',
                      color: '#1e293b',
                      transition: 'all 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f1f5f9')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#ffffff')}
                  >
                    <strong>{s.title}</strong>
                    <div style={{ fontSize: '0.725rem', color: '#64748b', marginTop: '0.15rem' }}>
                      Click to test live speech detection & complaint
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Drawer Footer Actions */}
          <div
            style={{
              padding: '0.85rem 1.25rem',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <button
              type="button"
              onClick={() => setIsComplaintModalOpen(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                border: 'none',
                background: 'none',
                color: '#dc2626',
                fontWeight: 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              <FileText size={15} />
              Register Complaint
            </button>

            <a
              href="tel:1930"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                color: '#1e293b',
                fontWeight: 600,
                fontSize: '0.8rem',
                textDecoration: 'none',
              }}
            >
              <Phone size={15} color="#dc2626" />
              1930 Helpline
            </a>
          </div>
        </div>
      )}

      {/* Complaint Registration Modal */}
      <ComplaintModal
        isOpen={isComplaintModalOpen}
        onClose={() => setIsComplaintModalOpen(false)}
        initialCategory={activeCategory}
        initialCallerNumber={callerNumber}
        transcript={transcript}
        evidenceSummary={detectedTriggers.map((d) => `${d.type}: ${d.warning}`).join('; ')}
        riskScore={riskScore}
      />
    </>
  );
}
