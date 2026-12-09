import { useState } from 'react';
import { Gamepad2, CheckCircle, XCircle, ChevronRight } from 'lucide-react';
import { useLang } from '../context/LangContext';

interface Scenario {
  id: string;
  message: string;
  correctAnswer: 'safe' | 'suspicious' | 'scam';
  explanation: string;
  category: string;
}

// All scenarios are CLEARLY FICTIONAL and labeled as examples
const SCENARIOS: Scenario[] = [
  {
    id: 's1',
    message: '⚠️ FICTIONAL EXAMPLE\n\nYour SBI account has been suspended. To reactivate, share your OTP and net banking password with our executive immediately. Call: 9876543210',
    correctAnswer: 'scam',
    explanation: 'This is a scam. Banks never ask for your OTP or password. The urgency ("immediately") and the request for a password are strong scam indicators.',
    category: 'OTP + Impersonation Scam',
  },
  {
    id: 's2',
    message: '⚠️ FICTIONAL EXAMPLE\n\nHi! Your Amazon order #405-XXXXX will be delivered tomorrow between 10am–2pm. No action needed.',
    correctAnswer: 'safe',
    explanation: 'This looks like a normal delivery notification. No OTP, no link to click, no urgency, no financial request. However, always verify through the official app.',
    category: 'Legitimate Delivery Message',
  },
  {
    id: 's3',
    message: '⚠️ FICTIONAL EXAMPLE\n\nCongratulations! You have won ₹25 Lakh in the Google Lucky Draw 2026. To claim, pay ₹5,000 processing fee to: UPI ID lucky@bank',
    correctAnswer: 'scam',
    explanation: 'This is a prize scam. You cannot win a lottery you did not enter. Any prize that asks for a fee first is a scam — real prizes never require upfront payment.',
    category: 'Lottery / Prize Scam',
  },
  {
    id: 's4',
    message: '⚠️ FICTIONAL EXAMPLE\n\nYour Aadhaar is linked to 3 illegal transactions. You are under digital arrest. Do not leave your home. Contact Officer Sharma immediately: 9111XXXXXX',
    correctAnswer: 'scam',
    explanation: '"Digital arrest" is NOT a real legal concept. Police do not arrest or investigate people via WhatsApp calls. This is a fear-based impersonation scam.',
    category: 'Digital Arrest / Police Impersonation',
  },
  {
    id: 's5',
    message: '⚠️ FICTIONAL EXAMPLE\n\nDear Customer, your account statement for August 2026 is ready. Log in to view it at hdfc.com',
    correctAnswer: 'suspicious',
    explanation: 'This could be legitimate, but verify independently. Do NOT click the link — instead, open your bank app directly. The message has no OTP request, which is a good sign, but you cannot be certain.',
    category: 'Potential Phishing / Legitimate Message',
  },
  {
    id: 's6',
    message: '⚠️ FICTIONAL EXAMPLE\n\nWork from home! Earn ₹15,000/day just by liking YouTube videos. No experience needed. Registration fee: ₹999 only. WhatsApp NOW.',
    correctAnswer: 'scam',
    explanation: 'This is a job scam. Legitimate employers never ask you to pay to start working. The promised income (₹15,000/day for liking videos) is completely unrealistic.',
    category: 'Job / Work-from-Home Scam',
  },
  {
    id: 's7',
    message: '⚠️ FICTIONAL EXAMPLE\n\nInstall AnyDesk on your phone. Our bank technician will connect to fix your net banking issue remotely.',
    correctAnswer: 'scam',
    explanation: 'Banks never ask you to install remote-access software. AnyDesk gives the caller complete control of your phone — they can see your OTPs, banking apps, and personal data.',
    category: 'Remote Access Scam',
  },
  {
    id: 's8',
    message: '⚠️ FICTIONAL EXAMPLE\n\nYour electricity bill of ₹3,240 is due. Pay by tonight to avoid disconnection. Pay here: bit.ly/electricity-pay',
    correctAnswer: 'suspicious',
    explanation: 'The urgency and URL shortener (bit.ly) are warning signs. Electricity companies do not send payment links via SMS. Pay through the official BESCOM/TGSPDCL app instead.',
    category: 'Utility Bill Scam',
  },
  {
    id: 's9',
    message: '⚠️ FICTIONAL EXAMPLE\n\nScan this QR code to receive ₹500 cashback on your last order. The cashback will be credited to your account in 2 minutes.',
    correctAnswer: 'scam',
    explanation: 'Scanning a QR code in UPI SENDS money FROM you — it never puts money IN your account. This is a classic UPI QR scam.',
    category: 'UPI QR Code Scam',
  },
  {
    id: 's10',
    message: '⚠️ FICTIONAL EXAMPLE\n\nHi Amma! It\'s me, Ravi. I lost my phone. This is my friend\'s number. Emergency — please send ₹20,000 to this account: XXXXXXXXXX. I\'ll explain later.',
    correctAnswer: 'scam',
    explanation: 'This is a family impersonation scam. Always call the person directly on their known number before sending money. If they truly lost their phone, they can reach you another way first.',
    category: 'Family Emergency Impersonation',
  },
];

type Answer = 'safe' | 'suspicious' | 'scam';

export default function SimulatePage() {
  const { t } = useLang();
  const [idx, setIdx]         = useState(0);
  const [chosen, setChosen]   = useState<Answer | null>(null);
  const [score, setScore]     = useState(0);
  const [complete, setComplete] = useState(false);

  const scenario = SCENARIOS[idx];

  const choose = (ans: Answer) => {
    if (chosen) return;
    setChosen(ans);
    if (ans === scenario.correctAnswer) setScore((s) => s + 1);
  };

  const next = () => {
    if (idx + 1 >= SCENARIOS.length) { setComplete(true); return; }
    setIdx((i) => i + 1);
    setChosen(null);
  };

  const restart = () => { setIdx(0); setChosen(null); setScore(0); setComplete(false); };

  if (complete) {
    const pct = Math.round((score / SCENARIOS.length) * 100);
    return (
      <div className="page" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>
          {pct >= 80 ? '🏆' : pct >= 60 ? '👍' : '📚'}
        </div>
        <h1 style={{ marginBottom: '0.5rem' }}>{t('simulateComplete')}</h1>
        <div style={{ fontSize: '3rem', fontWeight: 800, color: 'var(--color-navy)', margin: '1rem 0' }}>
          {score}/{SCENARIOS.length}
        </div>
        <div className="text-muted" style={{ marginBottom: '2rem' }}>
          {pct >= 80 ? 'Excellent! You\'re good at spotting scams.' : pct >= 60 ? 'Good job! Keep practising.' : 'Keep going — practice makes perfect.'}
        </div>
        <button className="btn btn-primary btn-full" onClick={restart}>{t('restartSimulation')}</button>
      </div>
    );
  }

  const isCorrect = chosen === scenario.correctAnswer;

  return (
    <div className="page">
      <div className="page-header">
        <Gamepad2 size={28} color="var(--color-navy)" />
        <div>
          <h1>{t('simulateTitle')}</h1>
          <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem' }}>{t('simulateDesc')}</p>
        </div>
      </div>

      {/* Progress */}
      <div style={{ marginBottom: '1rem' }}>
        <div className="row-between text-small text-muted" style={{ marginBottom: '0.375rem' }}>
          <span>Scenario {idx + 1} of {SCENARIOS.length}</span>
          <span>Score: {score}</span>
        </div>
        <div className="risk-bar-track">
          <div className="risk-bar-fill low" style={{ width: `${((idx) / SCENARIOS.length) * 100}%` }} />
        </div>
      </div>

      {/* Message */}
      <div className="sim-message-box">{scenario.message}</div>

      {/* Category label */}
      <div className="text-muted text-small" style={{ marginBottom: '1rem', textAlign: 'center' }}>{t('simulateQuestion')}</div>

      {/* Answer buttons */}
      <div className="stack" style={{ gap: '0.75rem', marginBottom: '1rem' }}>
        {(['safe', 'suspicious', 'scam'] as Answer[]).map((ans) => {
          const labels = { safe: t('safeChoice') as string, suspicious: t('suspiciousChoice') as string, scam: t('scamChoice') as string };
          const colors: Record<Answer, string> = {
            safe: chosen === ans || (chosen && ans === scenario.correctAnswer) ? (ans === scenario.correctAnswer ? 'var(--color-green)' : 'var(--color-gray-400)') : 'var(--color-gray-700)',
            suspicious: 'var(--color-amber-dark)',
            scam: 'var(--color-red)',
          };
          return (
            <button key={ans} className="btn btn-full"
              style={{ background: chosen && ans === scenario.correctAnswer ? 'var(--color-green-light)' : chosen && ans === chosen ? 'var(--color-red-light)' : 'var(--color-white)', border: `2px solid ${chosen && ans === scenario.correctAnswer ? 'var(--color-green)' : chosen && ans === chosen ? 'var(--color-red)' : 'var(--color-gray-200)'}`, color: colors[ans] }}
              onClick={() => choose(ans)} disabled={!!chosen}
              id={`sim-${ans}-btn`}>
              {labels[ans]}
            </button>
          );
        })}
      </div>

      {/* Feedback */}
      {chosen && (
        <div className={`card card-elevated ${isCorrect ? '' : ''}`} style={{ borderLeft: `4px solid ${isCorrect ? 'var(--color-green)' : 'var(--color-red)'}`, background: isCorrect ? 'var(--color-green-light)' : 'var(--color-red-light)', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
            {isCorrect ? <CheckCircle size={24} color="var(--color-green)" style={{ flexShrink: 0 }} /> : <XCircle size={24} color="var(--color-red)" style={{ flexShrink: 0 }} />}
            <div>
              <div style={{ fontWeight: 700, marginBottom: '0.375rem' }}>{isCorrect ? t('simulateCorrect') : t('simulateWrong')}</div>
              <div style={{ fontSize: '0.9rem', lineHeight: 1.6 }}>{scenario.explanation}</div>
              <div className="text-small text-muted" style={{ marginTop: '0.5rem' }}>Category: {scenario.category}</div>
            </div>
          </div>
        </div>
      )}

      {chosen && (
        <button className="btn btn-primary btn-full" onClick={next} id="sim-next-btn">
          {idx + 1 >= SCENARIOS.length ? `See Results (${score + (isCorrect ? 1 : 0)}/${SCENARIOS.length})` : <>{t('nextScenario')} <ChevronRight size={18} /></>}
        </button>
      )}
    </div>
  );
}
