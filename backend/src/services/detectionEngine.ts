/**
 * ScamSathi Detection Engine
 * Rule-based scam indicator detection for messages and URLs.
 * No external API required. Pure TypeScript.
 *
 * IMPORTANT: This system ASSISTS users — it never makes financial or legal
 * decisions on their behalf, and never claims 100% certainty.
 */

import { analyzeWithGemini, type AIAnalysisResult } from './aiAnalysisService';
import { redact } from './redactionService';

export type DetectionMode = 'HYBRID_AI' | 'RULE_FALLBACK';

export interface DetectedIndicator {
  type: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  evidence: string; // always redacted — no raw OTPs/PINs
  whyItMatters: string;
  whatToDo: string;
}

export interface DetectionResult {
  riskScore: number; // 0–100
  riskLevel: 'LOW' | 'CAUTION' | 'HIGH';
  category: string;
  indicators: DetectedIndicator[];
  explanation: string;
  couldBeLegitimate: boolean;
  confidence: 'KNOWN' | 'POTENTIAL' | 'UNKNOWN';
  detectionMode?: DetectionMode;
  aiDetails?: {
    aiRiskScore: number;
    ruleScore: number;
    manipulationTactics: string[];
    doSteps: string[];
    doNotSteps: string[];
  };
}

// ── Signal weights (sum capped at 100) ────────────────────────────────────────
export const WEIGHTS: Record<string, number> = {
  OTP_REQUEST: 25,
  PIN_PASSWORD_REQUEST: 25,
  REMOTE_ACCESS_REQUEST: 25,
  URGENCY_THREAT: 15,
  BANK_IMPERSONATION: 15,
  FINANCIAL_THREAT: 15,
  CREDENTIAL_REQUEST: 15,
  UNAUTHORIZED_TRANSACTION_CLAIM: 10,
  KYC_REQUEST: 15,
  PRIZE_LOTTERY_GUARANTEED_RETURN: 15,
  FINANCIAL_PAYMENT_REQUEST: 15,
  JOB_SCAM: 10,
  SUSPICIOUS_URL: 15,
};

// Hard signals — ANY single one forces at minimum CAUTION
const HARD_SIGNALS = new Set(['OTP_REQUEST', 'PIN_PASSWORD_REQUEST', 'REMOTE_ACCESS_REQUEST', 'CREDENTIAL_REQUEST']);

// ── Text Normalization Pipeline ───────────────────────────────────────────────
export function normalizeText(text: string): { normalized: string; clean: string; tokens: string[] } {
  const normalized = text
    .normalize('NFKC')
    .replace(/[…\u2026]/g, ' ... ')
    .replace(/[\u201C\u201D\u201E\u201F""]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B'']/g, "'")
    .replace(/[\u2013\u2014—–]/g, ' - ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

  const clean = normalized.replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const tokens = clean.split(' ').filter(Boolean);

  return { normalized, clean, tokens };
}

// ── Pattern library ───────────────────────────────────────────────────────────
const PATTERNS: {
  type: keyof typeof WEIGHTS;
  regex: RegExp;
  evidence: string;
  whyItMatters: string;
  whatToDo: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
}[] = [
  // 1. OTP Request (+25)
  {
    type: 'OTP_REQUEST',
    regex: /\b(provide|share|send|give|tell|enter|type|verify|submit|read|whats|what is)\b.{0,30}\b(otp|one[- ]?time[- ]?password|one[- ]?time[- ]?pin|verification code|auth.?code|security code)\b/i,
    evidence: '[OTP/verification code request detected]',
    whyItMatters: 'No legitimate bank, government agency, or company will ever ask you to share your OTP. Sharing an OTP immediately gives a scammer access to your money.',
    whatToDo: 'Do NOT share your OTP with anyone. Hang up and contact your bank using the official number on your card.',
    severity: 'HIGH',
  },
  {
    type: 'OTP_REQUEST',
    regex: /\b(otp|one[- ]?time[- ]?password|verification code)\b.{0,25}\b(required|needed|mandatory|share|provide|send|submit|expire|sent to you)\b/i,
    evidence: '[OTP urgency/request detected]',
    whyItMatters: 'Urgency around OTPs is designed to rush you into compromising your security credentials.',
    whatToDo: 'Stop immediately. Do not share or forward any code you received.',
    severity: 'HIGH',
  },
  {
    type: 'OTP_REQUEST',
    regex: /\b(code sent to|code you received|code on your phone|code from sms)\b/i,
    evidence: '[Request for SMS code detected]',
    whyItMatters: 'Attackers ask for SMS codes to bypass two-factor authentication on your accounts.',
    whatToDo: 'Never read or send verification codes to third parties.',
    severity: 'HIGH',
  },

  // 2. Urgency (+15)
  {
    type: 'URGENCY_THREAT',
    regex: /\b(\d+\s*(minutes?|mins?|hours?|hrs?)|within\s+\d+\s*(minutes?|mins?|hours?|hrs?)|immediately|urgent|today|right now|act immediately|final warning|last chance|before it expires|action required|without delay|deadline|time is running out|expires? today|valid for \d+)\b/i,
    evidence: '[Short deadline / urgent pressure detected]',
    whyItMatters: 'Creating extreme urgency or tight deadlines is the #1 tactic used to bypass rational judgment.',
    whatToDo: 'Pause and take a breath. Legitimate institutions do not demand immediate action within minutes.',
    severity: 'MEDIUM',
  },

  // 3. Bank / Institution Impersonation (+15)
  {
    type: 'BANK_IMPERSONATION',
    regex: /\b(bank security department|fraud prevention department|security team|cyber security department|bank customer care|customer care department|state bank|sbi|hdfc|icici|axis bank|kotak|punjab national|pnb|canara bank|rbi|reserve bank|income tax department|income tax|cyber crime branch|police department|telecom department|trai|uidai|aadhaar department|customs department)\b/i,
    evidence: '[Bank security / official institution claim detected]',
    whyItMatters: 'Scammers impersonate bank security or government departments to build trust and intimidate victims.',
    whatToDo: 'Verify independently by calling the official customer care number on the back of your card.',
    severity: 'MEDIUM',
  },

  // 4. Financial Threat / Account Lock (+15)
  {
    type: 'FINANCIAL_THREAT',
    regex: /\b(transaction becomes permanent|amount will be debited|money will be deducted|account\s*(has been|is|will be|got)?\s*(blocked|locked|frozen|suspended|closed|deactivated)|account has been flagged|permanent (deactivation|suspension|debit)|power will be cut|electricity disconnected|service terminated|penalty charged|legal action taken|arrest warrant|fir registered|permanent debit|non[- ]refundable)\b/i,
    evidence: '[Financial threat or account block warning detected]',
    whyItMatters: 'Threatening permanent debits or account blocks is designed to induce panic.',
    whatToDo: 'Check your official banking app directly. Do not follow instructions from unsolicited messages.',
    severity: 'HIGH',
  },

  // Suspicious Link in message (+15)
  {
    type: 'SUSPICIOUS_URL',
    regex: /\b(bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|is\.gd|cutt\.ly|ngrok|[a-z0-9-]+\.apk\b|https?:\/\/[^\s]+(kyc|verify|login|update|secure|claim|reward|sbi|hdfc|bank))/i,
    evidence: '[Suspicious link or URL shortener detected]',
    whyItMatters: 'Scam messages frequently include link shorteners or fake domains to direct victims to phishing pages.',
    whatToDo: 'Never click on links inside SMS or messages. Type the official URL yourself.',
    severity: 'HIGH',
  },

  // 5. Credential Request (+15)
  {
    type: 'CREDENTIAL_REQUEST',
    regex: /\b(account\s*\/?\s*card details|card details|account details|cvv|cvc|atm pin|mpin|m-pin|upi pin|netbanking password|internet banking password|card number|expiry date|login credentials|banking password|enter your (pin|password|cvv))\b/i,
    evidence: '[Sensitive banking credentials/card details request detected]',
    whyItMatters: 'Legitimate institutions already have your account records and will never request your PIN, CVV, or passwords.',
    whatToDo: 'Never enter or share banking passwords, PINs, or CVV numbers.',
    severity: 'HIGH',
  },
  {
    type: 'PIN_PASSWORD_REQUEST',
    regex: /\b(share|send|give|tell|provide|enter|type)\b.{0,30}\b(pin|password|passcode|atm pin|debit pin|mpin|m-pin|upi pin)\b/i,
    evidence: '[PIN/password request detected]',
    whyItMatters: 'Your PIN or password provides full transactional control over your account.',
    whatToDo: 'Never share your PIN or password with anyone, under any circumstances.',
    severity: 'HIGH',
  },

  // 6. Unauthorized Transaction Claim (+10)
  {
    type: 'UNAUTHORIZED_TRANSACTION_CLAIM',
    regex: /\b(unauthorized transaction|unauthorized debit|account has been flagged|flagged for suspicious activity|flagged due to|suspicious activity|fraudulent charge|did you authorize|money debited|transaction of rs|transaction alert|flagged account)\b/i,
    evidence: '[Unauthorized transaction / flagged account claim detected]',
    whyItMatters: 'Fake fraud alerts trick victims into thinking their money is already in danger, making them eager to comply.',
    whatToDo: 'Open your bank app directly to check real transactions. Never trust claims inside SMS or WhatsApp.',
    severity: 'MEDIUM',
  },

  // 7. Remote Access App (+25)
  {
    type: 'REMOTE_ACCESS_REQUEST',
    regex: /\b(anydesk|teamviewer|quicksupport|quick support|rustdesk|screen share|remote access|remote control|install.{0,20}app|download.{0,20}app|allow access)\b/i,
    evidence: '[Remote-access app installation request detected]',
    whyItMatters: 'Remote desktop apps give scammers total view and control of your device, enabling them to steal OTPs and passwords in real-time.',
    whatToDo: 'Do NOT install AnyDesk or any requested app. Immediately terminate the call or communication.',
    severity: 'HIGH',
  },

  // 8. KYC Threat (+15)
  {
    type: 'KYC_REQUEST',
    regex: /\b((expired|pending|incomplete|suspended|failed|update|verify|complete)\s*kyc|kyc\s*(expired|suspended|pending|incomplete|verification|update|verified)|complete\s*(your\s*)?kyc|update\s*(your\s*)?kyc|re-?kyc|kyc\b|link aadhaar|pan link)\b/i,
    evidence: '[KYC deactivation / update request detected]',
    whyItMatters: 'Fake KYC deadlines are used to harvest personal identity documents and hijack accounts.',
    whatToDo: 'Visit your official bank branch or log in to the official app to check KYC status.',
    severity: 'MEDIUM',
  },

  // 9. Financial / Payment Request (+15)
  {
    type: 'FINANCIAL_PAYMENT_REQUEST',
    regex: /\b(send money|transfer (funds|money|amount)|pay.{0,20}(now|immediately|fee|charge|deposit)|upi.{0,20}(transfer|send|payment)|wallet.{0,20}(transfer|send)|neft|imps|rtgs)\b/i,
    evidence: '[Unsolicited payment / money transfer request detected]',
    whyItMatters: 'Unexpected demands for payments or deposits are a signature marker of fraud.',
    whatToDo: 'Do not transfer money. Verify the authenticity of any payment request through official channels.',
    severity: 'HIGH',
  },

  // 10. Prize / Lottery (+15)
  {
    type: 'PRIZE_LOTTERY_GUARANTEED_RETURN',
    regex: /\b(congratulations|you.{0,20}won|winner|lottery|lucky draw|prize|reward.{0,20}claim|guaranteed (return|profit|income)|risk[- ]?free investment|double your money|get rich)\b/i,
    evidence: '[Prize / lottery / guaranteed returns claim detected]',
    whyItMatters: 'Guaranteed returns and un-entered lottery wins are fabricated lures to extract processing fees.',
    whatToDo: 'Do not pay any fee to claim a "prize." Real lotteries do not ask for upfront money.',
    severity: 'MEDIUM',
  },

  // 11. Job Scam (+10)
  {
    type: 'JOB_SCAM',
    regex: /\b(work from home|part[- ]?time job|earn \d+|per day earning|data entry job|typing job|online job|easy money|no experience needed|free registration)\b/i,
    evidence: '[Work-from-home / deposit job pattern detected]',
    whyItMatters: 'Fake job offers charge upfront "registration" or "kit" fees before disappearing.',
    whatToDo: 'Never pay upfront fees for employment.',
    severity: 'LOW',
  },
];

// ── Message detection ─────────────────────────────────────────────────────────
export function detectMessage(text: string): DetectionResult {
  const { normalized, clean } = normalizeText(text);
  const triggered: typeof PATTERNS[number][] = [];

  for (const pattern of PATTERNS) {
    // Check against raw text, unicode-normalized text, and clean punctuation-stripped text
    if (pattern.regex.test(text) || pattern.regex.test(normalized) || pattern.regex.test(clean)) {
      if (!triggered.find((t) => t.type === pattern.type)) {
        triggered.push(pattern);
      }
    }
  }

  const rawScore = triggered.reduce((sum, p) => sum + (WEIGHTS[p.type] || 0), 0);
  const riskScore = Math.min(100, rawScore);

  const hasHardSignal = triggered.some((p) => HARD_SIGNALS.has(p.type));
  const triggeredTypes = triggered.map((p) => p.type);

  // Classification:
  // 0–30: 🟢 Low Concern
  // 31–60: 🟠 Caution
  // 61–100: 🔴 High-Risk Indicators
  let riskLevel: 'LOW' | 'CAUTION' | 'HIGH';
  if (riskScore >= 61) {
    riskLevel = 'HIGH';
  } else if (riskScore >= 31 || hasHardSignal) {
    riskLevel = 'CAUTION';
  } else {
    riskLevel = 'LOW';
  }

  const indicators: DetectedIndicator[] = triggered.map((p) => ({
    type: p.type,
    severity: p.severity,
    evidence: p.evidence,
    whyItMatters: p.whyItMatters,
    whatToDo: p.whatToDo,
  }));

  const category = inferCategory(triggeredTypes);
  const confidence: 'KNOWN' | 'POTENTIAL' | 'UNKNOWN' =
    indicators.length >= 2 ? 'KNOWN' : indicators.length === 1 ? 'POTENTIAL' : 'UNKNOWN';

  const explanation = buildMessageExplanation(riskLevel, indicators, confidence, triggeredTypes, category);

  return {
    riskScore,
    riskLevel,
    category,
    indicators,
    explanation,
    couldBeLegitimate: riskLevel !== 'HIGH',
    confidence,
    detectionMode: 'RULE_FALLBACK',
  };
}

export interface HybridDetectionOptions {
  language?: 'en' | 'te';
  contextType?: 'MESSAGE' | 'CALL';
  aiAnalyzer?: (
    redactedText: string,
    language: 'en' | 'te',
    contextType: 'MESSAGE' | 'CALL'
  ) => Promise<AIAnalysisResult | null>;
}

function buildHybridExplanation(
  aiResult: AIAnalysisResult,
  ruleResult: DetectionResult,
  category: string,
  language: 'en' | 'te'
): string {
  const doNotHeader = language === 'te' ? 'చేయకూడనివి (DO NOT):' : 'DO NOT:';
  const doHeader = language === 'te' ? 'చేయవలసినవి (DO):' : 'DO:';
  const summaryLabel = language === 'te' ? 'AI + నియమాల విశ్లేషణ:' : 'AI + Rules Analysis:';

  const sections: string[] = [
    `Scam Type:\n${category}`,
    `${summaryLabel}\n${aiResult.plainExplanation}`,
  ];

  if (aiResult.manipulationTactics.length > 0) {
    const tacticsLabel = language === 'te' ? 'గుర్తించిన ఎత్తుగడలు:' : 'Detected Tactics:';
    sections.push(`${tacticsLabel}\n${aiResult.manipulationTactics.map((t) => `✓ ${t}`).join('\n')}`);
  } else if (ruleResult.indicators.length > 0) {
    sections.push(
      `Why are we warning you?\n${ruleResult.indicators.map((ind) => `✓ ${ind.whyItMatters}`).join('\n')}`
    );
  }

  if (aiResult.doNotSteps.length > 0) {
    sections.push(`${doNotHeader}\n${aiResult.doNotSteps.map((s) => `❌ ${s}`).join('\n')}`);
  }
  if (aiResult.doSteps.length > 0) {
    sections.push(`${doHeader}\n${aiResult.doSteps.map((s) => `✓ ${s}`).join('\n')}`);
  }

  return sections.join('\n\n');
}

/**
 * Hybrid AI + Rule Engine detection for messages and call transcripts.
 * Runs rule detection and Gemini analysis (on redacted text only) in parallel,
 * blends scores, enforces hard-signal floors, and falls back gracefully on AI failure.
 */
export async function detectMessageHybrid(
  text: string,
  options: HybridDetectionOptions = {}
): Promise<DetectionResult> {
  const language = options.language || 'en';
  const contextType = options.contextType || 'MESSAGE';
  const aiAnalyzer = options.aiAnalyzer || analyzeWithGemini;

  const redactedText = redact(text);

  const [ruleResult, aiResult] = await Promise.all([
    Promise.resolve(detectMessage(text)),
    aiAnalyzer(redactedText, language, contextType).catch(() => null),
  ]);

  if (!aiResult) {
    return {
      ...ruleResult,
      detectionMode: 'RULE_FALLBACK',
    };
  }

  const ruleScore = ruleResult.riskScore;
  const blendedScore = Math.round(0.45 * ruleScore + 0.55 * aiResult.aiRiskScore);
  let finalScore = Math.max(ruleScore, blendedScore);

  const hasHardSignal = ruleResult.indicators.some((ind) => HARD_SIGNALS.has(ind.type));
  if (hasHardSignal) {
    finalScore = Math.max(finalScore, 35);
  }
  finalScore = Math.min(100, Math.max(0, finalScore));

  let riskLevel: 'LOW' | 'CAUTION' | 'HIGH';
  if (finalScore >= 61) {
    riskLevel = 'HIGH';
  } else if (finalScore >= 31 || hasHardSignal) {
    riskLevel = 'CAUTION';
  } else {
    riskLevel = 'LOW';
  }

  const category =
    ruleResult.category !== 'General Suspicious Communication' && ruleScore >= 31
      ? ruleResult.category
      : aiResult.scamCategory || ruleResult.category;

  const confidence: 'KNOWN' | 'POTENTIAL' | 'UNKNOWN' =
    ruleResult.indicators.length >= 2 || finalScore >= 61
      ? 'KNOWN'
      : ruleResult.indicators.length === 1 || aiResult.aiRiskScore >= 31
      ? 'POTENTIAL'
      : 'UNKNOWN';

  const explanation = buildHybridExplanation(aiResult, ruleResult, category, language);

  return {
    riskScore: finalScore,
    riskLevel,
    category,
    indicators: ruleResult.indicators,
    explanation,
    couldBeLegitimate: riskLevel !== 'HIGH',
    confidence,
    detectionMode: 'HYBRID_AI',
    aiDetails: {
      aiRiskScore: aiResult.aiRiskScore,
      ruleScore,
      manipulationTactics: aiResult.manipulationTactics,
      doSteps: aiResult.doSteps,
      doNotSteps: aiResult.doNotSteps,
    },
  };
}

// ── URL heuristics ────────────────────────────────────────────────────────────
const SHORTENER_DOMAINS = new Set([
  'bit.ly', 'tinyurl.com', 'goo.gl', 't.co', 'rb.gy', 'is.gd', 'cutt.ly',
  'ow.ly', 'shorte.st', 'adf.ly', 'linktr.ee', 'tiny.cc',
]);

const IMPERSONATED_BRANDS = [
  'sbi', 'sbionline', 'hdfcbank', 'hdfcnet', 'icicibanklogin', 'axisbank',
  'kotakbank', 'paytm', 'phonepe', 'gpay', 'googlepay', 'bhimupi', 'rbi',
  'incometax', 'uidai', 'aadhaar', 'epfo', 'amazon', 'flipkart',
];

const SUSPICIOUS_KEYWORDS = [
  'verify', 'kyc', 'update-kyc', 'secure-login', 'account-update',
  'banking-secure', 'netbanking', 'reward-claim', 'prize-claim',
  'otp-verify', 'login-help', 'customer-support',
];

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function isBrandLookalike(domain: string): boolean {
  const domainBase = domain.replace(/\.(com|in|net|org|co\.in|gov\.in)$/, '').toLowerCase();
  return IMPERSONATED_BRANDS.some((brand) => {
    if (domainBase.includes(brand)) return false; // exact match OK — already caught by impersonation patterns
    const dist = levenshtein(domainBase, brand);
    return dist <= 2 && dist > 0;
  });
}

export function detectUrl(rawUrl: string): DetectionResult {
  const urlIndicators: DetectedIndicator[] = [];

  let parsedUrl: URL | null = null;
  try {
    const normalized = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
    parsedUrl = new URL(normalized);
  } catch {
    urlIndicators.push({
      type: 'MALFORMED_URL',
      severity: 'HIGH',
      evidence: '[Malformed URL — could not parse]',
      whyItMatters: 'A properly formatted URL should always be parseable. Malformed URLs are often used to trick users.',
      whatToDo: 'Do not open this link.',
    });
  }

  if (parsedUrl) {
    const hostname = parsedUrl.hostname.toLowerCase();
    const fullUrl = parsedUrl.toString();

    // Not HTTPS
    if (parsedUrl.protocol !== 'https:') {
      urlIndicators.push({
        type: 'NO_HTTPS',
        severity: 'MEDIUM',
        evidence: '[URL does not use HTTPS]',
        whyItMatters: 'Secure websites use HTTPS. An HTTP link for a financial or login page is a warning sign.',
        whatToDo: 'Avoid entering any information on non-HTTPS pages.',
      });
    }

    // IP-literal
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
      urlIndicators.push({
        type: 'IP_LITERAL_URL',
        severity: 'HIGH',
        evidence: '[URL uses an IP address instead of a domain name]',
        whyItMatters: 'Legitimate websites use domain names, not raw IP addresses. IP-address URLs are commonly used in phishing.',
        whatToDo: 'Do not open this link.',
      });
    }

    // Excessive subdomains (>3 dots in hostname)
    if ((hostname.match(/\./g) || []).length > 3) {
      urlIndicators.push({
        type: 'EXCESSIVE_SUBDOMAINS',
        severity: 'MEDIUM',
        evidence: '[URL has unusually many subdomains]',
        whyItMatters: 'Phishing sites often use deep subdomains to hide the real domain at the end.',
        whatToDo: 'Look at the last two parts of the domain before the first slash — that is the real website.',
      });
    }

    // URL shortener
    if (SHORTENER_DOMAINS.has(hostname)) {
      urlIndicators.push({
        type: 'URL_SHORTENER',
        severity: 'MEDIUM',
        evidence: `[URL uses a link shortener: ${hostname}]`,
        whyItMatters: 'Link shorteners hide the true destination. Scammers use them to disguise phishing links.',
        whatToDo: 'Do not click. If you need to check the destination, use a safe link expander service.',
      });
    }

    // Punycode / homoglyph
    if (hostname.includes('xn--') || /[^\x00-\x7F]/.test(hostname)) {
      urlIndicators.push({
        type: 'PUNYCODE_HOMOGLYPH',
        severity: 'HIGH',
        evidence: '[URL contains non-ASCII or punycode characters]',
        whyItMatters: 'Scammers use characters that look like regular letters to create fake lookalike domains.',
        whatToDo: 'Do not open this link.',
      });
    }

    // Suspicious keywords in URL
    const urlLower = fullUrl.toLowerCase();
    if (SUSPICIOUS_KEYWORDS.some((kw) => urlLower.includes(kw))) {
      urlIndicators.push({
        type: 'SUSPICIOUS_KEYWORDS',
        severity: 'MEDIUM',
        evidence: '[URL contains suspicious financial/security keywords]',
        whyItMatters: 'Phishing sites often embed words like "kyc," "verify," or "secure" in their URLs to appear trustworthy.',
        whatToDo: 'Verify the website by opening the official app or typing the domain yourself — never click the link.',
      });
    }

    // Long URL
    if (fullUrl.length > 120) {
      urlIndicators.push({
        type: 'LONG_URL',
        severity: 'LOW',
        evidence: '[URL is unusually long]',
        whyItMatters: 'Very long URLs can be used to hide the true destination or to embed tracking data.',
        whatToDo: 'Examine the domain name carefully.',
      });
    }

    // Brand lookalike
    if (isBrandLookalike(hostname)) {
      urlIndicators.push({
        type: 'BRAND_LOOKALIKE',
        severity: 'HIGH',
        evidence: `[Domain appears to be a lookalike of a known brand]`,
        whyItMatters: 'Scammers register domains that look almost identical to real bank and payment websites.',
        whatToDo: 'Do not enter any login details. Go directly to the official website by typing it yourself.',
      });
    }
  }

  const typeWeights: Record<string, number> = {
    MALFORMED_URL: 40,
    IP_LITERAL_URL: 35,
    BRAND_LOOKALIKE: 35,
    PUNYCODE_HOMOGLYPH: 35,
    NO_HTTPS: 20,
    EXCESSIVE_SUBDOMAINS: 20,
    URL_SHORTENER: 15,
    SUSPICIOUS_KEYWORDS: 20,
    LONG_URL: 5,
  };

  const rawScore = urlIndicators.reduce((sum, i) => sum + (typeWeights[i.type] || 10), 0);
  const riskScore = Math.min(100, rawScore);
  let riskLevel: 'LOW' | 'CAUTION' | 'HIGH';
  if (riskScore >= 60) riskLevel = 'HIGH';
  else if (riskScore >= 25) riskLevel = 'CAUTION';
  else riskLevel = 'LOW';

  const confidence: 'KNOWN' | 'POTENTIAL' | 'UNKNOWN' =
    urlIndicators.length >= 2 ? 'KNOWN' : urlIndicators.length === 1 ? 'POTENTIAL' : 'UNKNOWN';

  const explanation = buildUrlExplanation(riskLevel, urlIndicators, confidence);

  return {
    riskScore,
    riskLevel,
    category: 'PHISHING_URL',
    indicators: urlIndicators,
    explanation,
    couldBeLegitimate: riskLevel !== 'HIGH',
    confidence,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function inferCategory(types: string[]): string {
  if (types.includes('BANK_IMPERSONATION') && types.includes('OTP_REQUEST')) {
    return 'Bank Impersonation / OTP Scam';
  }
  if (types.includes('UNAUTHORIZED_TRANSACTION_CLAIM') && types.includes('OTP_REQUEST')) {
    return 'Bank Impersonation / OTP Scam';
  }
  if (types.includes('REMOTE_ACCESS_REQUEST')) {
    return 'Remote Access App Scam';
  }
  if (types.includes('KYC_REQUEST')) {
    return 'KYC Suspension / Phishing Scam';
  }
  if (types.includes('OTP_REQUEST') && types.includes('URGENCY_THREAT')) {
    return 'Urgent OTP Extortion Scam';
  }
  if (types.includes('OTP_REQUEST')) {
    return 'OTP Scam';
  }
  if (types.includes('BANK_IMPERSONATION')) {
    return 'Bank Impersonation Scam';
  }
  if (types.includes('PRIZE_LOTTERY_GUARANTEED_RETURN')) {
    return 'Lottery / Investment Scam';
  }
  if (types.includes('JOB_SCAM')) {
    return 'Job / Work-From-Home Scam';
  }
  if (types.includes('URGENCY_THREAT') && types.includes('FINANCIAL_THREAT')) {
    return 'Financial Threat Phishing';
  }
  if (types.includes('FINANCIAL_PAYMENT_REQUEST')) {
    return 'Unauthorized Payment Scam';
  }
  if (types.includes('URGENCY_THREAT')) {
    return 'Urgent Phishing Scam';
  }
  return 'General Suspicious Communication';
}

function buildMessageExplanation(
  riskLevel: 'LOW' | 'CAUTION' | 'HIGH',
  indicators: DetectedIndicator[],
  confidence: 'KNOWN' | 'POTENTIAL' | 'UNKNOWN',
  triggeredTypes: string[],
  category: string
): string {
  if (indicators.length === 0) {
    return 'We did not find any commonly known scam indicators in this message. However, absence of a signal does not guarantee the message is safe. If anything feels suspicious, verify independently through an official channel.';
  }

  // 1. Evidence extraction ("Why are we warning you?")
  const reasons: string[] = [];
  if (triggeredTypes.includes('BANK_IMPERSONATION')) {
    reasons.push('✓ The message claims to be from a bank security department or official institution.');
  }
  if (triggeredTypes.includes('UNAUTHORIZED_TRANSACTION_CLAIM')) {
    reasons.push('✓ It claims there is an unauthorized transaction or that your account has been flagged.');
  }
  if (triggeredTypes.includes('URGENCY_THREAT')) {
    reasons.push('✓ It creates a very short deadline or pressures you to act immediately.');
  }
  if (triggeredTypes.includes('OTP_REQUEST')) {
    reasons.push('✓ It asks the user to provide an OTP or verification code.');
  }
  if (triggeredTypes.includes('CREDENTIAL_REQUEST') || triggeredTypes.includes('PIN_PASSWORD_REQUEST')) {
    reasons.push('✓ It requests sensitive account information, PIN, password, or card credentials.');
  }
  if (triggeredTypes.includes('FINANCIAL_THREAT')) {
    reasons.push('✓ It threatens that a transaction will become permanent or your account will be blocked.');
  }
  if (triggeredTypes.includes('REMOTE_ACCESS_REQUEST')) {
    reasons.push('✓ It asks you to install remote access or screen-sharing software (e.g. AnyDesk).');
  }
  if (triggeredTypes.includes('KYC_REQUEST')) {
    reasons.push('✓ It claims your KYC is expired and requires urgent verification.');
  }
  if (triggeredTypes.includes('PRIZE_LOTTERY_GUARANTEED_RETURN')) {
    reasons.push('✓ It promises lottery winnings, guaranteed investment returns, or cash rewards.');
  }
  if (triggeredTypes.includes('JOB_SCAM')) {
    reasons.push('✓ It advertises easy work-from-home jobs requiring upfront registration fees.');
  }
  if (triggeredTypes.includes('FINANCIAL_PAYMENT_REQUEST')) {
    reasons.push('✓ It demands money transfers or advance payments.');
  }

  // Fallback if no specific template matched
  if (reasons.length === 0) {
    for (const ind of indicators) {
      reasons.push(`✓ ${ind.evidence.replace(/\[|\]/g, '')}: ${ind.whyItMatters}`);
    }
  }

  // 2. Recommended Action (DO NOT and DO)
  const doNots: string[] = [];
  const dos: string[] = [];

  if (triggeredTypes.includes('OTP_REQUEST')) {
    doNots.push('❌ Share the OTP or verification code with anyone');
  }
  if (triggeredTypes.includes('CREDENTIAL_REQUEST') || triggeredTypes.includes('PIN_PASSWORD_REQUEST') || triggeredTypes.includes('OTP_REQUEST')) {
    doNots.push('❌ Share your PIN, password, or card CVV');
    doNots.push('❌ Provide card/account credentials');
  }
  if (triggeredTypes.includes('REMOTE_ACCESS_REQUEST')) {
    doNots.push('❌ Install AnyDesk, TeamViewer, or any screen-sharing software');
  }
  doNots.push('❌ Follow instructions from the suspicious communication or click links inside it');

  dos.push("✓ Open your bank's official app directly or visit your branch.");
  dos.push('✓ Check your recent transactions in the official app.');
  dos.push('✓ Contact the bank using an independently verified official channel (e.g. number on your card).');
  if (riskLevel === 'HIGH') {
    dos.push('✓ If you shared credentials or lost funds, immediately call the National Cybercrime Helpline at 1930.');
  }

  return `Scam Type:
${category}

Why are we warning you?
${reasons.join('\n')}

🚨 Recommended Action

DO NOT:
${doNots.join('\n')}

DO:
${dos.join('\n')}`;
}

function buildUrlExplanation(
  riskLevel: 'LOW' | 'CAUTION' | 'HIGH',
  indicators: DetectedIndicator[],
  confidence: 'KNOWN' | 'POTENTIAL' | 'UNKNOWN'
): string {
  if (indicators.length === 0) {
    return 'We did not find obvious warning signs in this URL. However, we cannot confirm it is safe. Please verify the website by opening the official app or typing the address yourself — never through a link you received.';
  }
  const levelText =
    riskLevel === 'HIGH'
      ? 'This URL has multiple characteristics commonly seen in phishing and scam links.'
      : riskLevel === 'CAUTION'
      ? 'This URL has some characteristics that warrant caution.'
      : 'This URL has a minor warning sign.';

  const indicatorList = indicators
    .map((i) => `• ${i.evidence.replace(/\[|\]/g, '')}: ${i.whyItMatters}`)
    .join('\n');

  const confidenceNote =
    confidence === 'KNOWN'
      ? 'These patterns are well-documented in phishing links.'
      : confidence === 'POTENTIAL'
      ? 'These are heuristic signals — not definitive proof, but worth being cautious about.'
      : '';

  return `${levelText}\n\n${indicatorList}\n\n${confidenceNote}`.trim();
}
