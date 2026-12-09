import { detectMessage, detectMessageHybrid, detectUrl, DetectedIndicator } from './detectionEngine';
import { redact, truncateEvidence } from './redactionService';

describe('Redaction Service', () => {
  it('redacts OTP numbers', () => {
    const text = 'Your one time code is 849201 for login';
    const result = redact(text);
    expect(result).not.toContain('849201');
    expect(result).toContain('[NUMBER-REDACTED]');
  });

  it('redacts credit/debit card numbers', () => {
    const text = 'Card ending 4532-1234-5678-9012 update immediately';
    const result = redact(text);
    expect(result).not.toContain('4532-1234-5678-9012');
    expect(result).toContain('[CARD-NUMBER-REDACTED]');
  });

  it('redacts UPI IDs', () => {
    const text = 'Transfer amount to rahul99@okicici right now';
    const result = redact(text);
    expect(result).not.toContain('rahul99@okicici');
    expect(result).toContain('[UPI-ID-REDACTED]');
  });

  it('truncates evidence text to safe length', () => {
    const longText = 'A'.repeat(500);
    const truncated = truncateEvidence(longText, 100);
    expect(truncated.length).toBeLessThanOrEqual(102); // 100 + ellipsis char
  });
});

describe('Detection Engine - Message Analysis', () => {
  it('classifies normal family message as LOW risk', () => {
    const message = 'Hello Grandma, we are visiting this weekend for lunch! Let me know if you need groceries.';
    const result = detectMessage(message);
    expect(result.riskLevel).toBe('LOW');
    expect(result.riskScore).toBeLessThan(35);
    expect(result.couldBeLegitimate).toBe(true);
  });

  it('detects high-risk phishing asking for OTP and threatening account block', () => {
    const message = 'URGENT: Your SBI account has been suspended due to expired KYC. Please share your OTP immediately to avoid permanent deactivation: bit.ly/sbi-verify';
    const result = detectMessage(message);
    expect(result.riskLevel).toBe('HIGH');
    expect(result.riskScore).toBeGreaterThanOrEqual(60);
    expect(result.indicators.some((i: DetectedIndicator) => i.type === 'OTP_REQUEST')).toBe(true);
    expect(result.indicators.some((i: DetectedIndicator) => i.type === 'KYC_REQUEST')).toBe(true);
  });

  it('detects remote access scam apps', () => {
    const message = 'Dear customer, install AnyDesk to verify your electricity bill payment failure or power will be cut tonight.';
    const result = detectMessage(message);
    expect(['CAUTION', 'HIGH']).toContain(result.riskLevel);
    expect(result.indicators.some((i: DetectedIndicator) => i.type === 'REMOTE_ACCESS_REQUEST')).toBe(true);
  });

  it('detects normalized text with ellipses and multiple scam indicators', () => {
    const message = 'Your account has been flagged… provide the OTP… 5 minutes…';
    const result = detectMessage(message);
    expect(result.riskScore).toBeGreaterThanOrEqual(50);
    expect(result.indicators.some((i: DetectedIndicator) => i.type === 'OTP_REQUEST')).toBe(true);
    expect(result.indicators.some((i: DetectedIndicator) => i.type === 'URGENCY_THREAT')).toBe(true);
    expect(result.indicators.some((i: DetectedIndicator) => i.type === 'UNAUTHORIZED_TRANSACTION_CLAIM')).toBe(true);
    expect(result.explanation).toContain('Why are we warning you?');
    expect(result.explanation).toContain('DO NOT:');
    expect(result.explanation).toContain('DO:');
  });

  it('accurately scores multi-signal bank impersonation scam to 95/100', () => {
    const message =
      'Your account has been flagged for an unauthorized transaction by bank security department. Provide the OTP within 5 minutes or the transaction becomes permanent and account/card details will be blocked.';
    const result = detectMessage(message);
    expect(result.riskScore).toBe(95);
    expect(result.riskLevel).toBe('HIGH');
    expect(result.category).toBe('Bank Impersonation / OTP Scam');
    expect(result.explanation).toContain('✓ The message claims to be from a bank security department or official institution.');
    expect(result.explanation).toContain('✓ It claims there is an unauthorized transaction or that your account has been flagged.');
    expect(result.explanation).toContain('✓ It creates a very short deadline or pressures you to act immediately.');
    expect(result.explanation).toContain('✓ It asks the user to provide an OTP or verification code.');
    expect(result.explanation).toContain('✓ It requests sensitive account information, PIN, password, or card credentials.');
    expect(result.explanation).toContain('✓ It threatens that a transaction will become permanent or your account will be blocked.');
    expect(result.explanation).toContain('❌ Share the OTP or verification code with anyone');
    expect(result.explanation).toContain("✓ Open your bank's official app directly or visit your branch.");
  });
});

describe('Detection Engine - URL Analysis', () => {
  it('detects known URL shorteners with suspicious keywords as CAUTION/HIGH risk', () => {
    const url = 'https://bit.ly/sbi-kyc-verify-urgent';
    const result = detectUrl(url);
    expect(['CAUTION', 'HIGH']).toContain(result.riskLevel);
    expect(result.indicators.some((i: DetectedIndicator) => i.type === 'URL_SHORTENER')).toBe(true);
  });

  it('detects raw IP addresses used as domains', () => {
    const url = 'http://192.168.1.100/login';
    const result = detectUrl(url);
    expect(result.indicators.some((i: DetectedIndicator) => i.type === 'IP_LITERAL_URL')).toBe(true);
  });
});

describe('Hybrid AI + Rule Detection Engine', () => {
  it('blends rule and AI scores, enforces redacted input to AI, and preserves hard-signal floor', async () => {
    let receivedRedactedText = '';
    const message = 'Mee SBI account block avtundi, OTP 849201 cheppandi urgent ga rahul@okicici';

    // Case 1: High AI detection on Tenglish/redacted text where rule score is moderate
    const hybridResult = await detectMessageHybrid(message, {
      language: 'te',
      contextType: 'MESSAGE',
      aiAnalyzer: async (redactedText) => {
        receivedRedactedText = redactedText;
        return {
          aiRiskScore: 92,
          scamCategory: 'Bank Impersonation / OTP Scam',
          manipulationTactics: ['Urgency pressure', 'OTP elicitation'],
          plainExplanation: 'ఇది నకిలీ బ్యాంక్ సందేశం. మీ OTP ఎవరికీ చెప్పకండి.',
          doSteps: ['మీ బ్యాంకు అధికారిక యాప్‌ను తెరవండి.'],
          doNotSteps: ['మీ OTP లేదా PIN పంచుకోవద్దు.'],
        };
      },
    });

    // Privacy check: raw OTP & UPI ID must never reach the AI analyzer
    expect(receivedRedactedText).not.toContain('849201');
    expect(receivedRedactedText).not.toContain('rahul@okicici');
    expect(receivedRedactedText).toContain('[NUMBER-REDACTED]');
    expect(receivedRedactedText).toContain('[UPI-ID-REDACTED]');

    expect(hybridResult.detectionMode).toBe('HYBRID_AI');
    const ruleBaseline = detectMessage(message).riskScore;
    const expectedBlended = Math.round(0.45 * ruleBaseline + 0.55 * 92);
    expect(hybridResult.riskScore).toBe(Math.max(ruleBaseline, expectedBlended));
    expect(hybridResult.riskLevel).toBe('HIGH');

    // Case 2: Hard-signal floor (>= 35, minimum CAUTION) even if AI returns a low score
    const floorResult = await detectMessageHybrid('Please share your OTP immediately', {
      aiAnalyzer: async () => ({
        aiRiskScore: 5,
        scamCategory: 'Benign',
        manipulationTactics: [],
        plainExplanation: 'Looks okay.',
        doSteps: ['Verify'],
        doNotSteps: ['Do not rush'],
      }),
    });

    expect(floorResult.detectionMode).toBe('HYBRID_AI');
    expect(floorResult.riskScore).toBeGreaterThanOrEqual(35);
    expect(['CAUTION', 'HIGH']).toContain(floorResult.riskLevel);
  });

  it('gracefully falls back to rule engine when AI analyzer fails or times out', async () => {
    const message = 'URGENT: Install AnyDesk now or your SBI account will be blocked.';
    const ruleOnly = detectMessage(message);

    const fallbackResult = await detectMessageHybrid(message, {
      aiAnalyzer: async () => {
        throw new Error('Simulated Gemini timeout');
      },
    });

    expect(fallbackResult.detectionMode).toBe('RULE_FALLBACK');
    expect(fallbackResult.riskScore).toBe(ruleOnly.riskScore);
    expect(fallbackResult.riskLevel).toBe(ruleOnly.riskLevel);
    expect(fallbackResult.indicators.length).toBe(ruleOnly.indicators.length);
  });
});
