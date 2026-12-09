import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Minimize2,
  Maximize2,
  X,
  Radio,
} from 'lucide-react';
import api from '../lib/api';
import { useLang } from '../context/LangContext';
import {
  type InCallScenario,
  DEFAULT_CALL_SCENARIOS,
  createLiveCallScenario,
} from '../data/callScenarios';
import {
  evaluateLiveSpeech,
  playFraudAlertBeep,
  speakFraudAlertToUser,
} from '../utils/liveCallDetector';
import ComplaintModal from './ComplaintModal';

interface CallerCheckInfo {
  classification: 'SAVED_TRUSTED' | 'KNOWN_FRAUD_NUMBER' | 'UNKNOWN_NUMBER';
  isSavedContact: boolean;
  isKnownFraud: boolean;
  shouldAutoMonitor: boolean;
  contactName?: string;
  relationship?: string;
  reportCount: number;
  reason: string;
}

interface AndroidInCallInterfaceProps {
  isOpen: boolean;
  onClose: () => void;
  scenario?: InCallScenario | null;
}

export default function AndroidInCallInterface({
  isOpen,
  onClose,
  scenario = null,
}: AndroidInCallInterfaceProps) {
  if (!isOpen) return null;
  return (
    <AndroidInCallSession
      key={scenario?.id || 'default'}
      onClose={onClose}
      scenario={scenario}
    />
  );
}

function AndroidInCallSession({
  onClose,
  scenario = null,
}: {
  onClose: () => void;
  scenario?: InCallScenario | null;
}) {
  const { lang } = useLang();

  const [activeCall, setActiveCall] = useState<InCallScenario>(
    scenario || DEFAULT_CALL_SCENARIOS[0]
  );
  const [callState, setCallState] = useState<'INCOMING' | 'CONNECTED' | 'ENDED'>('INCOMING');
  const [isMinimized, setIsMinimized] = useState(false);
  const [callDuration, setCallDuration] = useState(0);

  // Caller classification (Saved vs Unsaved vs Known Fraud)
  const [callerCheck, setCallerCheck] = useState<CallerCheckInfo | null>(null);
  const [customTestNumber, setCustomTestNumber] = useState('');

  // In-Call phone controls
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(true);
  const [isKeypadOpen, setIsKeypadOpen] = useState(false);

  // ScamSathi In-Call Shield
  const [isShieldActive, setIsShieldActive] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [riskScore, setRiskScore] = useState(0);
  const [riskLevel, setRiskLevel] = useState<'LOW' | 'CAUTION' | 'HIGH'>('LOW');
  const [warningMessage, setWarningMessage] = useState('');
  const [detectionMode, setDetectionMode] = useState<'HYBRID_AI' | 'RULE_FALLBACK' | null>(null);
  const [isComplaintModalOpen, setIsComplaintModalOpen] = useState(false);
  const [isPlayingScammerVoice, setIsPlayingScammerVoice] = useState(false);
  const [isPlayingSiren, setIsPlayingSiren] = useState(false);
  const [micStatus, setMicStatus] = useState<'idle' | 'listening' | 'unsupported' | 'denied'>('idle');

  const recognitionRef = useRef<any>(null);
  const timerRef = useRef<any>(null);
  const lastAlertLevelRef = useRef<'LOW' | 'CAUTION' | 'HIGH'>('LOW');
  const lastBackendCallRef = useRef<number>(0);
  const lastBackendTextRef = useRef<string>('');
  const shouldKeepListeningRef = useRef<boolean>(false);

  const stopAll = useCallback(() => {
    shouldKeepListeningRef.current = false;
    if (timerRef.current) clearInterval(timerRef.current);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingScammerVoice(false);
    setMicStatus('idle');
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAll();
    };
  }, [stopAll]);

  // Automatically check incoming caller number against Trusted Contacts & Scam Reports
  useEffect(() => {
    let active = true;
    const numberToCheck = activeCall.callerNumber;
    if (!numberToCheck) return;

    api
      .post<CallerCheckInfo>('/api/analyze/caller-check', { phoneNumber: numberToCheck })
      .then(({ data }) => {
        if (active) setCallerCheck(data);
      })
      .catch(() => {
        if (active) {
          setCallerCheck({
            classification: 'UNKNOWN_NUMBER',
            isSavedContact: false,
            isKnownFraud: false,
            shouldAutoMonitor: true,
            reportCount: 0,
            reason: 'Unsaved number. Live Call Guardian will automatically monitor this call.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [activeCall.callerNumber]);

  // Duration timer when connected
  useEffect(() => {
    if (callState === 'CONNECTED') {
      timerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callState]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const triggerAlertEscalation = useCallback(
    (newLevel: 'LOW' | 'CAUTION' | 'HIGH', speakAlert: boolean) => {
      const rank = { LOW: 0, CAUTION: 1, HIGH: 2 };
      if (rank[newLevel] > rank[lastAlertLevelRef.current]) {
        lastAlertLevelRef.current = newLevel;
        playFraudAlertBeep();
        if (speakAlert) {
          speakFraudAlertToUser(lang === 'te' ? 'te' : 'en', newLevel === 'HIGH');
        }
      }
    },
    [lang]
  );

  // Real-time evaluation: instant client-side + debounced Hybrid AI backend verification
  const evaluateCallSpeech = useCallback(
    async (text: string, targetCall: InCallScenario, forceBackend = false, allowVoiceAlert = true) => {
      const cleaned = text.trim();
      if (!cleaned) return;

      // 1. Instant client-side detection (0ms latency)
      const instant = evaluateLiveSpeech(cleaned);
      if (instant.riskScore > 0) {
        setRiskScore((prev) => Math.max(prev, instant.riskScore));
        setRiskLevel((prev) => {
          const rank = { LOW: 0, CAUTION: 1, HIGH: 2 };
          const next = rank[instant.riskLevel] > rank[prev] ? instant.riskLevel : prev;
          return next;
        });
        if (instant.topWarning) {
          setWarningMessage((prev) => prev || instant.topWarning);
        }
        if (instant.riskLevel !== 'LOW') {
          triggerAlertEscalation(instant.riskLevel, allowVoiceAlert);
        }
      }

      // 2. Debounced backend Hybrid AI + Rule Engine scan
      const now = Date.now();
      const lengthDelta = Math.abs(cleaned.length - lastBackendTextRef.current.length);
      if (!forceBackend && (now - lastBackendCallRef.current < 3500 || lengthDelta < 18)) {
        return;
      }

      lastBackendCallRef.current = now;
      lastBackendTextRef.current = cleaned;

      try {
        const res = await api.post('/api/analyze/call', {
          text: cleaned,
          callerNumber: targetCall.callerNumber,
          language: lang,
          storeHistory: true,
        });

        if (res.data) {
          const backendScore = res.data.riskScore as number;
          const backendLevel = res.data.riskLevel as 'LOW' | 'CAUTION' | 'HIGH';
          setRiskScore(backendScore);
          setRiskLevel(backendLevel);
          setWarningMessage(res.data.callGuidance || instant.topWarning || targetCall.threatMessage);
          setDetectionMode(res.data.detectionMode || null);

          if (backendLevel !== 'LOW') {
            triggerAlertEscalation(backendLevel, allowVoiceAlert);
          }
        }
      } catch {
        // Keep instant client-side evaluation if backend call fails
        if (instant.riskScore === 0 && targetCall.transcript) {
          setRiskScore(88);
          setRiskLevel('HIGH');
          setWarningMessage(targetCall.threatMessage);
        }
      }
    },
    [lang, triggerAlertEscalation]
  );

  // Scammer voice audio simulator (for preset scenarios)
  const speakScammerAudio = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-IN';
      utterance.rate = 0.95;
      utterance.onstart = () => setIsPlayingScammerVoice(true);
      utterance.onend = () => setIsPlayingScammerVoice(false);
      utterance.onerror = () => setIsPlayingScammerVoice(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  // Web Speech API for real caller on speakerphone
  const startMicListening = useCallback(
    (targetCall: InCallScenario) => {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setMicStatus('unsupported');
        return;
      }

      try {
        shouldKeepListeningRef.current = true;
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = lang === 'te' ? 'te-IN' : 'en-IN';

        recognition.onstart = () => setMicStatus('listening');
        recognition.onresult = (event: any) => {
          let combined = '';
          let hasFinal = false;
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript + ' ';
            if (event.results[i].isFinal) hasFinal = true;
          }
          const updated = combined.trim();
          setTranscript(updated);
          void evaluateCallSpeech(updated, targetCall, hasFinal, true);
        };

        recognition.onerror = (e: any) => {
          console.warn('In-call speech error:', e.error);
          if (e.error === 'not-allowed') {
            shouldKeepListeningRef.current = false;
            setMicStatus('denied');
          }
        };

        recognition.onend = () => {
          if (shouldKeepListeningRef.current && recognitionRef.current) {
            try {
              recognition.start();
            } catch {
              // ignore restart collision
            }
          }
        };

        recognition.start();
        recognitionRef.current = recognition;
        setMicStatus('listening');
      } catch (e) {
        console.warn('Speech recognition init error:', e);
        setMicStatus('unsupported');
      }
    },
    [evaluateCallSpeech, lang]
  );

  // Activate In-Call Shield
  const activateShield = (targetCall: InCallScenario = activeCall) => {
    setIsShieldActive(true);

    if (targetCall.transcript) {
      setTranscript(targetCall.transcript);
      // Avoid overlapping TTS alert with simulated scammer audio playback
      void evaluateCallSpeech(targetCall.transcript, targetCall, true, false);
      speakScammerAudio(targetCall.transcript);
    } else {
      startMicListening(targetCall);
    }
  };

  // Answer call: auto-arm Live Call Guardian when caller is NOT saved (or for scam demos)
  const handleAnswerCall = (selectedScenario?: InCallScenario) => {
    const targetCall = selectedScenario || activeCall;
    if (selectedScenario) {
      setActiveCall(selectedScenario);
    }
    setCallState('CONNECTED');

    const shouldAuto =
      Boolean(targetCall.transcript) ||
      !callerCheck ||
      callerCheck.shouldAutoMonitor;

    if (shouldAuto) {
      activateShield(targetCall);
    }
  };

  // End call
  const handleEndCall = () => {
    stopAll();
    setCallState('ENDED');
    setTimeout(() => {
      onClose();
    }, 1000);
  };

  const playDeterrentWarning = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const warningText =
        'Notice: This call is being monitored, recorded, and reported to the Indian National Cyber Crime Helpline 1930 by ScamSathi AI.';
      const utterance = new SpeechSynthesisUtterance(warningText);
      utterance.lang = 'en-IN';
      utterance.rate = 1.0;
      utterance.pitch = 1.1;
      setIsPlayingSiren(true);
      utterance.onend = () => setIsPlayingSiren(false);
      utterance.onerror = () => setIsPlayingSiren(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  const switchIncomingToCustomNumber = () => {
    const num = customTestNumber.trim();
    if (!num) return;
    const customCall = createLiveCallScenario(num, 'Incoming Call');
    setCallerCheck(null);
    setTranscript('');
    setRiskScore(0);
    setRiskLevel('LOW');
    setWarningMessage('');
    lastAlertLevelRef.current = 'LOW';
    setActiveCall(customCall);
  };

  /* ─────────────────────────────────────────────────────────────────────────────
     1. MINIMIZED STATE: Floating Android Call Head (PiP Bubble)
  ───────────────────────────────────────────────────────────────────────────── */
  if (isMinimized) {
    return (
      <div
        onClick={() => setIsMinimized(false)}
        style={{
          position: 'fixed',
          top: 'max(4.5rem, 12%)',
          right: '0.75rem',
          zIndex: 99999,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          backgroundColor: riskLevel === 'HIGH' ? '#7f1d1d' : riskLevel === 'CAUTION' ? '#78350f' : '#0f172a',
          color: '#ffffff',
          padding: '0.55rem 0.85rem',
          borderRadius: '999px',
          boxShadow: '0 20px 30px rgba(0, 0, 0, 0.4), 0 0 15px rgba(220, 38, 38, 0.4)',
          border: `2px solid ${riskLevel === 'HIGH' ? '#ef4444' : riskLevel === 'CAUTION' ? '#f59e0b' : '#6366f1'}`,
          maxWidth: 'calc(100vw - 1.5rem)',
        }}
        title="Tap to return to In-Call Monitor"
        role="button"
        tabIndex={0}
      >
        <div
          style={{
            width: 30,
            height: 30,
            borderRadius: '50%',
            backgroundColor: riskLevel === 'HIGH' ? '#dc2626' : riskLevel === 'CAUTION' ? '#d97706' : '#22c55e',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Phone size={15} color="#ffffff" />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {riskLevel === 'HIGH' ? '🚨 FRAUD DETECTED' : riskLevel === 'CAUTION' ? '⚠️ SUSPICIOUS CALL' : '📞 Active Call'}
          </div>
          <div style={{ fontSize: '0.68rem', color: '#cbd5e1' }}>
            {formatTimer(callDuration)} • Tap to Expand
          </div>
        </div>
        <Maximize2 size={15} style={{ flexShrink: 0 }} />
      </div>
    );
  }

  const isFraudAlert = riskLevel === 'HIGH' || riskLevel === 'CAUTION';

  /* ─────────────────────────────────────────────────────────────────────────────
     2. FULL-SCREEN ANDROID IN-CALL DIALER SCREEN (Mobile-First Responsive)
  ───────────────────────────────────────────────────────────────────────────── */
  return (
    <div
      className="incall-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: '#090d16',
        zIndex: 99998,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backdropFilter: 'blur(10px)',
      }}
    >
      <div className="incall-frame">
        {/* Status Bar */}
        <div
          style={{
            padding: '0.65rem 1.25rem 0.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.75rem',
            color: '#94a3b8',
            flexShrink: 0,
          }}
        >
          <span>{isShieldActive ? '🛡️ Auto-Guard ON' : 'Safora Call Guard'}</span>
          <div
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              backgroundColor: '#020617',
              border: '2px solid #1e293b',
            }}
          />
          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
            <Radio size={13} color={isShieldActive ? '#22c55e' : '#94a3b8'} />
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: '0.2rem' }}
              title="Minimize to Floating Bubble"
              aria-label="Minimize Call"
            >
              <Minimize2 size={16} />
            </button>
            <button
              type="button"
              onClick={handleEndCall}
              style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: '0.2rem' }}
              title="Exit Call"
              aria-label="Exit Call"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Caller Profile Header */}
        <div
          style={{
            padding: '0.75rem 1.15rem 0.4rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              backgroundColor:
                callerCheck?.isSavedContact
                  ? '#059669'
                  : callerCheck?.isKnownFraud
                  ? '#dc2626'
                  : activeCall.avatarBg || '#475569',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.65rem',
              fontWeight: 800,
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.4)',
              border: '3px solid rgba(255, 255, 255, 0.15)',
              marginBottom: '0.5rem',
              position: 'relative',
            }}
          >
            {(callerCheck?.contactName || activeCall.callerName).slice(0, 1).toUpperCase()}
            {isShieldActive && (
              <div
                style={{
                  position: 'absolute',
                  bottom: -2,
                  right: -2,
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  backgroundColor: riskLevel === 'HIGH' ? '#dc2626' : riskLevel === 'CAUTION' ? '#d97706' : '#6366f1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '2px solid #0f172a',
                }}
              >
                <ShieldAlert size={13} color="#ffffff" />
              </div>
            )}
          </div>

          <h2 style={{ margin: '0 0 0.15rem', fontSize: '1.15rem', fontWeight: 800, color: '#f8fafc' }}>
            {callerCheck?.contactName ||
              (callerCheck?.classification === 'UNKNOWN_NUMBER' && activeCall.isLiveMic
                ? 'Unsaved New Number'
                : activeCall.callerName)}
          </h2>

          <div style={{ fontSize: '0.85rem', color: '#94a3b8', letterSpacing: '0.02em', marginBottom: '0.35rem' }}>
            {activeCall.callerNumber}
          </div>

          {/* Automatic Caller Classification Pill */}
          {callerCheck ? (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: callerCheck.isSavedContact
                  ? 'rgba(16, 185, 129, 0.15)'
                  : callerCheck.isKnownFraud
                  ? 'rgba(239, 68, 68, 0.2)'
                  : 'rgba(245, 158, 11, 0.18)',
                color: callerCheck.isSavedContact
                  ? '#6ee7b7'
                  : callerCheck.isKnownFraud
                  ? '#fca5a5'
                  : '#fcd34d',
                padding: '0.25rem 0.7rem',
                borderRadius: '999px',
                fontSize: '0.72rem',
                fontWeight: 700,
                border: `1px solid ${
                  callerCheck.isSavedContact
                    ? 'rgba(16, 185, 129, 0.35)'
                    : callerCheck.isKnownFraud
                    ? 'rgba(239, 68, 68, 0.45)'
                    : 'rgba(245, 158, 11, 0.4)'
                }`,
                maxWidth: '100%',
              }}
            >
              {callerCheck.isSavedContact ? <ShieldCheck size={13} /> : <AlertTriangle size={13} />}
              <span>
                {callerCheck.isSavedContact
                  ? `Saved Contact (${callerCheck.relationship})`
                  : callerCheck.isKnownFraud
                  ? `Reported Fraud Number (${callerCheck.reportCount}) • Auto-Monitor`
                  : 'Unsaved New Number • Auto-Monitor Armed'}
              </span>
            </div>
          ) : (
            <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
              {activeCall.callerTag || 'Checking contacts & fraud registry...'}
            </div>
          )}

          <div
            style={{
              marginTop: '0.35rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              color: callState === 'CONNECTED' ? '#4ade80' : '#cbd5e1',
            }}
          >
            {callState === 'INCOMING'
              ? 'Incoming Voice Call...'
              : callState === 'CONNECTED'
              ? `${formatTimer(callDuration)} • In Progress`
              : 'Call Disconnected'}
          </div>
        </div>

        {/* Middle Scrollable HUD */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: '0.6rem 1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
          }}
        >
          {callState === 'CONNECTED' && (
            <>
              {/* In-Call Shield Status Box */}
              <div
                style={{
                  background: isShieldActive
                    ? riskLevel === 'HIGH'
                      ? 'linear-gradient(135deg, rgba(220, 38, 38, 0.28) 0%, rgba(153, 27, 27, 0.38) 100%)'
                      : riskLevel === 'CAUTION'
                      ? 'linear-gradient(135deg, rgba(217, 119, 6, 0.25) 0%, rgba(146, 64, 14, 0.35) 100%)'
                      : 'linear-gradient(135deg, rgba(99, 102, 241, 0.25) 0%, rgba(67, 56, 202, 0.35) 100%)'
                    : 'rgba(30, 41, 59, 0.7)',
                  borderRadius: '1rem',
                  padding: '0.8rem 0.95rem',
                  border: `1.5px solid ${
                    isShieldActive
                      ? riskLevel === 'HIGH'
                        ? '#ef4444'
                        : riskLevel === 'CAUTION'
                        ? '#f59e0b'
                        : '#818cf8'
                      : '#334155'
                  }`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.45rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                    <ShieldAlert
                      size={18}
                      color={isShieldActive ? (riskLevel === 'HIGH' ? '#f87171' : '#a5b4fc') : '#94a3b8'}
                    />
                    <strong style={{ fontSize: '0.82rem', color: '#f8fafc' }}>
                      {isShieldActive ? 'Live Call Guardian: ACTIVE' : 'Live Call Guardian: Standby'}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (isShieldActive) {
                        setIsShieldActive(false);
                        stopAll();
                      } else {
                        activateShield(activeCall);
                      }
                    }}
                    style={{
                      backgroundColor: isShieldActive ? '#dc2626' : '#6366f1',
                      color: '#ffffff',
                      border: 'none',
                      padding: '0.32rem 0.7rem',
                      borderRadius: '0.5rem',
                      fontWeight: 700,
                      fontSize: '0.72rem',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {isShieldActive ? 'Pause' : 'Monitor Now'}
                  </button>
                </div>

                {isShieldActive && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', marginBottom: '0.25rem', gap: '0.5rem' }}>
                      <span style={{ color: '#cbd5e1' }}>
                        {detectionMode === 'HYBRID_AI' ? '✨ AI + Rules' : 'Live Risk Meter'}
                      </span>
                      <strong
                        style={{
                          color: riskLevel === 'HIGH' ? '#f87171' : riskLevel === 'CAUTION' ? '#fbbf24' : '#4ade80',
                        }}
                      >
                        {riskLevel === 'HIGH' ? '🚨 HIGH RISK FRAUD' : riskLevel === 'CAUTION' ? '⚠️ CAUTION' : '✅ SAFE'} ({riskScore}/100)
                      </strong>
                    </div>

                    <div style={{ height: 6, backgroundColor: '#1e293b', borderRadius: 999, overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${Math.max(5, riskScore)}%`,
                          backgroundColor: riskLevel === 'HIGH' ? '#ef4444' : riskLevel === 'CAUTION' ? '#f59e0b' : '#22c55e',
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Active Fraud Warning Flash Box */}
              {isShieldActive && isFraudAlert && (
                <div
                  style={{
                    backgroundColor: riskLevel === 'HIGH' ? 'rgba(239, 68, 68, 0.22)' : 'rgba(245, 158, 11, 0.18)',
                    border: `2px solid ${riskLevel === 'HIGH' ? '#ef4444' : '#f59e0b'}`,
                    borderRadius: '0.9rem',
                    padding: '0.75rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: riskLevel === 'HIGH' ? '#fca5a5' : '#fde68a', marginBottom: '0.3rem' }}>
                    <AlertTriangle size={16} />
                    <strong style={{ fontSize: '0.8rem' }}>
                      {riskLevel === 'HIGH' ? 'FRAUD SPEECH DETECTED — HANG UP' : 'SUSPICIOUS CALL LANGUAGE'}
                    </strong>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: '#f8fafc', lineHeight: 1.4 }}>
                    {warningMessage || activeCall.threatMessage}
                  </p>

                  <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setIsComplaintModalOpen(true)}
                      style={{
                        flex: '1 1 130px',
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        border: 'none',
                        padding: '0.5rem',
                        borderRadius: '0.5rem',
                        fontWeight: 700,
                        fontSize: '0.74rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <FileText size={13} />
                      Register Complaint
                    </button>

                    <button
                      type="button"
                      onClick={playDeterrentWarning}
                      style={{
                        flex: '1 1 110px',
                        backgroundColor: '#7f1d1d',
                        color: '#fecaca',
                        border: '1px solid #ef4444',
                        padding: '0.5rem',
                        borderRadius: '0.5rem',
                        fontWeight: 600,
                        fontSize: '0.74rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <Volume2 size={13} />
                      {isPlayingSiren ? 'Playing...' : 'Play Warning'}
                    </button>
                  </div>
                </div>
              )}

              {/* Live Speech Transcript + Optional Caller Speech Simulator Input */}
              {isShieldActive && (
                <div
                  style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid #334155',
                    borderRadius: '0.85rem',
                    padding: '0.7rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#94a3b8' }}>
                      🎙️ Live Caller Speech Stream
                    </span>
                    {micStatus === 'listening' && (
                      <span style={{ fontSize: '0.68rem', color: '#4ade80' }}>● Mic Listening</span>
                    )}
                    {isPlayingScammerVoice && (
                      <span style={{ fontSize: '0.68rem', color: '#4ade80' }}>● Speaking</span>
                    )}
                  </div>

                  {micStatus === 'denied' && (
                    <div style={{ fontSize: '0.72rem', color: '#fca5a5', marginBottom: '0.35rem' }}>
                      Microphone blocked — type what the caller says below to test live detection.
                    </div>
                  )}

                  <div
                    style={{
                      maxHeight: '75px',
                      overflowY: 'auto',
                      fontSize: '0.78rem',
                      color: '#e2e8f0',
                      lineHeight: 1.4,
                      whiteSpace: 'pre-wrap',
                      marginBottom: activeCall.isLiveMic ? '0.45rem' : 0,
                    }}
                  >
                    {transcript || 'Listening on speakerphone... speak or type caller words below.'}
                  </div>

                  {activeCall.isLiveMic && (
                    <input
                      type="text"
                      value={transcript}
                      onChange={(e) => {
                        setTranscript(e.target.value);
                        void evaluateCallSpeech(e.target.value, activeCall, false, true);
                      }}
                      placeholder="Or type caller speech (e.g. 'Share your OTP now')..."
                      style={{
                        width: '100%',
                        padding: '0.45rem 0.6rem',
                        borderRadius: '0.45rem',
                        border: '1px solid #475569',
                        backgroundColor: '#020617',
                        color: '#f8fafc',
                        fontSize: '0.76rem',
                      }}
                    />
                  )}
                </div>
              )}
            </>
          )}

          {/* Incoming Screen: Test Custom Number + Quick Scam Scenarios */}
          {callState === 'INCOMING' && (
            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div
                style={{
                  backgroundColor: 'rgba(30, 41, 59, 0.75)',
                  border: '1px solid #334155',
                  borderRadius: '0.75rem',
                  padding: '0.65rem',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                  📞 Test Any Phone Number (Saved vs Unsaved Auto-Guard):
                </div>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <input
                    type="tel"
                    value={customTestNumber}
                    onChange={(e) => setCustomTestNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '0.45rem 0.6rem',
                      borderRadius: '0.45rem',
                      border: '1px solid #475569',
                      backgroundColor: '#0f172a',
                      color: '#f8fafc',
                      fontSize: '0.78rem',
                    }}
                  />
                  <button
                    type="button"
                    onClick={switchIncomingToCustomNumber}
                    style={{
                      padding: '0.45rem 0.7rem',
                      borderRadius: '0.45rem',
                      border: 'none',
                      backgroundColor: '#4338ca',
                      color: '#ffffff',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Check
                  </button>
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', textAlign: 'center', marginBottom: '0.4rem' }}>
                  💡 Or tap a simulated scam call to test auto-detection:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {DEFAULT_CALL_SCENARIOS.map((scen) => (
                    <button
                      key={scen.id}
                      type="button"
                      onClick={() => {
                        setActiveCall(scen);
                        handleAnswerCall(scen);
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '0.55rem 0.75rem',
                        borderRadius: '0.7rem',
                        backgroundColor: 'rgba(30, 41, 59, 0.7)',
                        border: '1px solid #334155',
                        color: '#f8fafc',
                        fontSize: '0.76rem',
                        cursor: 'pointer',
                      }}
                    >
                      <strong>{scen.callerName}</strong>
                      <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>{scen.callerTag}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        {callState === 'CONNECTED' ? (
          <div
            style={{
              padding: '0.85rem 1.25rem 1.25rem',
              backgroundColor: 'rgba(2, 6, 23, 0.75)',
              borderTop: '1px solid rgba(255, 255, 255, 0.06)',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '0.75rem',
                justifyItems: 'center',
                marginBottom: '0.9rem',
              }}
            >
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.25rem',
                  background: 'none',
                  border: 'none',
                  color: isMuted ? '#f87171' : '#cbd5e1',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: '50%',
                    backgroundColor: isMuted ? 'rgba(239, 68, 68, 0.3)' : 'rgba(51, 65, 85, 0.6)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
                </div>
                <span style={{ fontSize: '0.72rem' }}>{isMuted ? 'Unmute' : 'Mute'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsKeypadOpen(!isKeypadOpen)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.25rem',
                  background: 'none',
                  border: 'none',
                  color: isKeypadOpen ? '#818cf8' : '#cbd5e1',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: '50%',
                    backgroundColor: isKeypadOpen ? 'rgba(99, 102, 241, 0.3)' : 'rgba(51, 65, 85, 0.6)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1rem',
                    fontWeight: 700,
                  }}
                >
                  :::
                </div>
                <span style={{ fontSize: '0.72rem' }}>Keypad</span>
              </button>

              <button
                type="button"
                onClick={() => setIsSpeaker(!isSpeaker)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.25rem',
                  background: 'none',
                  border: 'none',
                  color: isSpeaker ? '#4ade80' : '#cbd5e1',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: '50%',
                    backgroundColor: isSpeaker ? 'rgba(34, 197, 94, 0.25)' : 'rgba(51, 65, 85, 0.6)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {isSpeaker ? <Volume2 size={20} /> : <VolumeX size={20} />}
                </div>
                <span style={{ fontSize: '0.72rem' }}>Speaker</span>
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={handleEndCall}
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: '50%',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 8px 24px rgba(220, 38, 38, 0.45)',
                }}
                title="Hang Up Call"
                aria-label="Hang Up Call"
              >
                <PhoneOff size={26} />
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: '1.25rem 2rem 1.75rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
              <button
                type="button"
                onClick={handleEndCall}
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: '50%',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 8px 24px rgba(220, 38, 38, 0.4)',
                }}
                aria-label="Decline Call"
              >
                <PhoneOff size={26} />
              </button>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Decline</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
              <button
                type="button"
                onClick={() => handleAnswerCall()}
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: '50%',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 8px 24px rgba(22, 163, 74, 0.4)',
                }}
                aria-label="Answer Call with Shield"
              >
                <Phone size={26} />
              </button>
              <span style={{ fontSize: '0.78rem', color: '#86efac', fontWeight: 700 }}>
                Answer & Guard
              </span>
            </div>
          </div>
        )}
      </div>

      <ComplaintModal
        isOpen={isComplaintModalOpen}
        onClose={() => setIsComplaintModalOpen(false)}
        initialCategory={activeCall.scamType}
        initialCallerNumber={activeCall.callerNumber}
        transcript={transcript}
        evidenceSummary={warningMessage || activeCall.threatMessage}
        riskScore={riskScore}
      />
    </div>
  );
}
