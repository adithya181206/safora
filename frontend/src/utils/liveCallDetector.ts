export interface LiveTrigger {
  type: string;
  severity: 'HIGH' | 'MEDIUM';
  warning: string;
}

export interface LiveEvaluation {
  riskScore: number;
  riskLevel: 'LOW' | 'CAUTION' | 'HIGH';
  triggers: LiveTrigger[];
  topWarning: string;
}

const LIVE_TRIGGERS: {
  pattern: RegExp;
  type: string;
  severity: 'HIGH' | 'MEDIUM';
  warning: string;
}[] = [
  {
    pattern: /\b(digital arrest|narcotics|cbi officer|customs|illegal parcel|cyber police|crime branch|arrest warrant|supreme court|keep your camera on)\b/i,
    type: 'DIGITAL_ARREST',
    severity: 'HIGH',
    warning: '"Digital arrest" is NOT real. Police and courts never arrest or demand money on phone/video calls.',
  },
  {
    pattern: /\b(otp|one[- ]?time[- ]?password|verification code|share pin|atm pin|upi pin|cvv|netbanking password|security code)\b/i,
    type: 'OTP_THEFT',
    severity: 'HIGH',
    warning: 'Caller is asking for an OTP, PIN, or password. Real banks and officials NEVER ask for these.',
  },
  {
    pattern: /\b(account blocked|account suspended|deactivated within|will be blocked|urgent kyc|kyc unlinked|pan card link)\b/i,
    type: 'BANK_IMPERSONATION',
    severity: 'HIGH',
    warning: 'Urgent threats of account suspension are designed to panic you into sharing banking credentials.',
  },
  {
    pattern: /\b(anydesk|teamviewer|quicksupport|quick support|rustdesk|screen share|install this apk|download app)\b/i,
    type: 'REMOTE_ACCESS',
    severity: 'HIGH',
    warning: 'Never install remote-access or screen-sharing apps. They give scammers full control of your phone.',
  },
  {
    pattern: /\b(electricity disconnected|power supply cutoff|electricity bill unpaid|power will be cut)\b/i,
    type: 'UTILITY_FRAUD',
    severity: 'HIGH',
    warning: 'Electricity boards never cut power overnight or demand urgent personal UPI payments on calls.',
  },
  {
    pattern: /\b(transfer money|send money|security deposit|reserve account|scan qr|cashback reward|processing fee)\b/i,
    type: 'PAYMENT_EXTORTION',
    severity: 'HIGH',
    warning: 'Caller is pressuring you to transfer funds or scan a QR code. Hang up immediately.',
  },
  {
    pattern: /\b(urgent|immediately|right now|within \d+ minutes|police arrival|legal action)\b/i,
    type: 'URGENCY_PRESSURE',
    severity: 'MEDIUM',
    warning: 'High-pressure urgency is a classic social engineering tactic. Pause and hang up.',
  },
];

/**
 * Instant, zero-latency client-side evaluator for live streaming call transcripts.
 * Keeps UI alerts instantaneous while backend Hybrid AI verification runs debounced.
 */
export function evaluateLiveSpeech(transcript: string): LiveEvaluation {
  const clean = transcript.trim();
  if (!clean) {
    return {
      riskScore: 0,
      riskLevel: 'LOW',
      triggers: [],
      topWarning: '',
    };
  }

  const matched: LiveTrigger[] = [];
  let score = 0;

  for (const item of LIVE_TRIGGERS) {
    if (item.pattern.test(clean)) {
      if (!matched.some((m) => m.type === item.type)) {
        matched.push({
          type: item.type,
          severity: item.severity,
          warning: item.warning,
        });
        score += item.severity === 'HIGH' ? 38 : 22;
      }
    }
  }

  const riskScore = Math.min(100, score);
  const riskLevel: 'LOW' | 'CAUTION' | 'HIGH' =
    riskScore >= 61 ? 'HIGH' : riskScore >= 31 ? 'CAUTION' : 'LOW';

  return {
    riskScore,
    riskLevel,
    triggers: matched,
    topWarning: matched[0]?.warning || '',
  };
}

/**
 * Plays a gentle yet unmistakable Web Audio safety chime when scam speech is detected.
 */
export function playFraudAlertBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [880, 660, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.14, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.14);
    });

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 700);
  } catch {
    // Ignore audio context blocks when autoplay is restricted
  }
}

/**
 * Announces an audible protective alert to the user via Web Speech API.
 */
export function speakFraudAlertToUser(lang: 'en' | 'te', isHigh: boolean): void {
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const message =
      lang === 'te'
        ? isHigh
          ? 'హెచ్చరిక! ఈ కాల్‌లో మోసపూరిత మాటలు గుర్తించబడ్డాయి. దయచేసి వెంటనే కాల్ కట్ చేయండి. OTP లేదా డబ్బు పంపవద్దు.'
          : 'జాగ్రత్త! అనుమానాస్పద మాటలు గుర్తించబడ్డాయి. వ్యక్తిగత వివరాలు పంచుకోవద్దు.'
        : isHigh
        ? 'Warning! Scam phrases detected on this call. Please hang up immediately and never share OTP or send money.'
        : 'Caution! Suspicious urgency or financial request detected on this call. Verify before acting.';
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = lang === 'te' ? 'te-IN' : 'en-IN';
    utterance.rate = 0.98;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors
  }
}
