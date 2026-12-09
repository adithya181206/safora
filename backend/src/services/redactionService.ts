/**
 * Redaction service — strips sensitive credential data from strings
 * before they are stored in the database.
 * Stores a placeholder instead of the real value.
 */

const REDACTION_RULES: { pattern: RegExp; replacement: string }[] = [
  // Card numbers (16-digit groups)
  { pattern: /\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g, replacement: '[CARD-NUMBER-REDACTED]' },
  // Aadhaar (12 digit)
  { pattern: /\b\d{4}\s\d{4}\s\d{4}\b/g, replacement: '[AADHAAR-REDACTED]' },
  // Bank account numbers (9–18 digits)
  { pattern: /\b\d{9,18}\b/g, replacement: '[ACCOUNT-NUMBER-REDACTED]' },
  // CVV
  { pattern: /\b(cvv|cvc)\s*[:=]?\s*\d{3,4}\b/gi, replacement: '[CVV-REDACTED]' },
  // UPI IDs
  { pattern: /\b[a-z0-9._-]+@[a-z]+\b/gi, replacement: '[UPI-ID-REDACTED]' },
  // IFSC codes
  { pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, replacement: '[IFSC-REDACTED]' },
  // PAN
  { pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, replacement: '[PAN-REDACTED]' },
  // Standalone OTPs / verification codes (4–8 digit standalone numbers)
  { pattern: /\b\d{4,8}\b/g, replacement: '[NUMBER-REDACTED]' },
];

export function redact(text: string): string {
  let result = text;
  for (const rule of REDACTION_RULES) {
    result = result.replace(rule.pattern, rule.replacement);
  }
  return result;
}

// Truncate stored evidence to avoid storing excessive message content
export function truncateEvidence(text: string, maxLength = 200): string {
  const redacted = redact(text);
  if (redacted.length <= maxLength) return redacted;
  return redacted.slice(0, maxLength) + '…';
}
