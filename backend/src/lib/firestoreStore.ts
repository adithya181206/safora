import { getDb } from './firebase';
import type { DocumentReference, Timestamp } from 'firebase-admin/firestore';

export const COLLECTIONS = {
  USERS: 'users',
  ANALYSES: 'analyses',
  TRUSTED_CONTACTS: 'trustedContacts',
  SCAM_REPORTS: 'scamReports',
  SCAM_PATTERNS: 'scamPatterns',
  FEEDBACK: 'feedback',
  ADMIN_LOGS: 'adminLogs',
} as const;

export type UserRole = 'USER' | 'ADMIN';
export type SupportedLanguage = 'en' | 'te';

export interface UserDoc {
  id: string;
  name: string;
  phone?: string | null;
  email: string;
  preferredLanguage: SupportedLanguage;
  role: UserRole;
  fontSizeScale: number;
  retentionDays: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface DetectedIndicatorItem {
  id: string;
  indicatorType: string;
  severity: string;
  evidence: string;
}

export interface AnalysisDoc {
  id: string;
  userId: string;
  inputType: 'MESSAGE' | 'CALL' | 'URL';
  riskLevel: 'LOW' | 'CAUTION' | 'HIGH';
  riskScore: number;
  category: string | null;
  language: SupportedLanguage;
  explanation: string;
  rawInput: string | null;
  detectedIndicators: DetectedIndicatorItem[];
  createdAt: Date;
}

export interface TrustedContactDoc {
  id: string;
  userId: string;
  name: string;
  phone: string;
  relationship: string;
  createdAt: Date;
}

export interface ScamReportDoc {
  id: string;
  userId: string;
  category: string;
  messageHash: string | null;
  urlHash: string | null;
  description: string | null;
  language: SupportedLanguage;
  status: string;
  createdAt: Date;
}

export interface ScamPatternDoc {
  id: string;
  category: string;
  pattern: string;
  description: string;
  severity: string;
  language: SupportedLanguage;
  createdAt: Date;
}

export interface FeedbackDoc {
  id: string;
  analysisId: string;
  userId: string;
  correctPrediction?: boolean | null;
  comment?: string | null;
  createdAt: Date;
}

export function toDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate();
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

const FIRESTORE_BATCH_LIMIT = 450;

/**
 * Deletes an arbitrary number of Firestore document references in safe batches.
 */
export async function commitBatchDeletes(refs: DocumentReference[]): Promise<number> {
  if (refs.length === 0) return 0;
  const db = getDb();
  let deleted = 0;

  for (let i = 0; i < refs.length; i += FIRESTORE_BATCH_LIMIT) {
    const chunk = refs.slice(i, i + FIRESTORE_BATCH_LIMIT);
    const batch = db.batch();
    for (const ref of chunk) {
      batch.delete(ref);
    }
    await batch.commit();
    deleted += chunk.length;
  }

  return deleted;
}

/**
 * Loads a user's Firestore profile by Firebase UID, or provisions a default
 * profile on first sign-in.
 */
export async function getOrCreateUserProfile(params: {
  uid: string;
  email: string;
  name?: string;
  roleFromClaim?: string;
}): Promise<UserDoc> {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.USERS).doc(params.uid);
  const snap = await ref.get();

  if (snap.exists) {
    const data = snap.data()!;
    const role: UserRole =
      params.roleFromClaim === 'ADMIN' || data.role === 'ADMIN' ? 'ADMIN' : 'USER';

    return {
      id: snap.id,
      name: String(data.name || params.name || params.email.split('@')[0] || 'User'),
      phone: data.phone ?? null,
      email: String(data.email || params.email),
      preferredLanguage: data.preferredLanguage === 'te' ? 'te' : 'en',
      role,
      fontSizeScale: typeof data.fontSizeScale === 'number' ? data.fontSizeScale : 1.0,
      retentionDays: typeof data.retentionDays === 'number' ? data.retentionDays : 90,
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    };
  }

  const now = new Date();
  const newUser: Omit<UserDoc, 'id'> = {
    name: params.name || params.email.split('@')[0] || 'User',
    phone: null,
    email: params.email,
    preferredLanguage: 'en',
    role: params.roleFromClaim === 'ADMIN' ? 'ADMIN' : 'USER',
    fontSizeScale: 1.0,
    retentionDays: 90,
    createdAt: now,
    updatedAt: now,
  };

  await ref.set(newUser);
  return { id: params.uid, ...newUser };
}
