import crypto from 'crypto';
import { getDb } from '../lib/firebase';
import { COLLECTIONS, toDate } from '../lib/firestoreStore';

export type CallerClassification = 'SAVED_TRUSTED' | 'KNOWN_FRAUD_NUMBER' | 'UNKNOWN_NUMBER';

export interface CallerCheckResult {
  normalizedDigits: string;
  classification: CallerClassification;
  isSavedContact: boolean;
  isKnownFraud: boolean;
  shouldAutoMonitor: boolean;
  contactName?: string;
  relationship?: string;
  reportCount: number;
  reason: string;
}

/**
 * Normalizes a phone number to comparable digits (last 10 digits for >=10-digit numbers).
 */
export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length > 10) {
    return digits.slice(-10);
  }
  return digits;
}

/**
 * Classifies an incoming caller number against:
 * 1) User's Saved Trusted Contacts
 * 2) Registered Scam Reports (zero PII returned — only aggregate count)
 * 3) Unknown / Unsaved Number (auto-arms Call Guardian)
 */
export async function checkIncomingCaller(
  userId: string,
  callerNumber: string
): Promise<CallerCheckResult> {
  const trimmed = callerNumber.trim();
  const normalized = normalizePhoneDigits(trimmed);

  if (!normalized || normalized.length < 4) {
    return {
      normalizedDigits: normalized,
      classification: 'UNKNOWN_NUMBER',
      isSavedContact: false,
      isKnownFraud: false,
      shouldAutoMonitor: true,
      reportCount: 0,
      reason: 'Hidden or unsaved caller ID. Live Call Guardian will automatically monitor this call.',
    };
  }

  const db = getDb();

  // 1. Check user's saved trusted contacts
  const contactsSnap = await db
    .collection(COLLECTIONS.TRUSTED_CONTACTS)
    .where('userId', '==', userId)
    .get();

  const contacts = contactsSnap.docs.map((d) => d.data());
  const matchedContact = contacts.find((c) => {
    const contactDigits = normalizePhoneDigits(String(c.phone || ''));
    return contactDigits.length >= 4 && contactDigits === normalized;
  });

  if (matchedContact) {
    return {
      normalizedDigits: normalized,
      classification: 'SAVED_TRUSTED',
      isSavedContact: true,
      isKnownFraud: false,
      shouldAutoMonitor: false,
      contactName: String(matchedContact.name),
      relationship: String(matchedContact.relationship),
      reportCount: 0,
      reason: `Matched your saved contact: ${matchedContact.name} (${matchedContact.relationship}).`,
    };
  }

  // 2. Check registered scam reports by SHA-256 hash or normalized digits in "Reported Caller:" line
  const exactHash = crypto.createHash('sha256').update(trimmed).digest('hex');
  const normalizedHash = crypto.createHash('sha256').update(normalized).digest('hex');

  const reportsSnap = await db.collection(COLLECTIONS.SCAM_REPORTS).get();
  const recentReports = reportsSnap.docs
    .map((d) => d.data())
    .sort((a, b) => toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime())
    .slice(0, 500);

  let reportCount = 0;
  for (const r of recentReports) {
    if (r.messageHash && (r.messageHash === exactHash || r.messageHash === normalizedHash)) {
      reportCount += 1;
      continue;
    }
    if (typeof r.description === 'string') {
      const firstLine = r.description.split('\n')[0] || '';
      if (firstLine.startsWith('Reported Caller:')) {
        const reportedDigits = normalizePhoneDigits(firstLine.replace('Reported Caller:', ''));
        if (reportedDigits && reportedDigits === normalized) {
          reportCount += 1;
        }
      }
    }
  }

  if (reportCount > 0) {
    return {
      normalizedDigits: normalized,
      classification: 'KNOWN_FRAUD_NUMBER',
      isSavedContact: false,
      isKnownFraud: true,
      shouldAutoMonitor: true,
      reportCount,
      reason: `Warning: This unsaved number matches ${reportCount} registered scam report(s). Live Call Guardian will auto-monitor.`,
    };
  }

  // 3. Unsaved / new number
  return {
    normalizedDigits: normalized,
    classification: 'UNKNOWN_NUMBER',
    isSavedContact: false,
    isKnownFraud: false,
    shouldAutoMonitor: true,
    reportCount: 0,
    reason: 'New or unsaved number not in your contacts. Live Call Guardian will automatically monitor speech for scam signs.',
  };
}
