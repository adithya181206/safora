import 'dotenv/config';
import { v4 as uuidv4 } from 'uuid';
import { validateEnv } from '../lib/env';
import { getDb, getFirebaseAuth } from '../lib/firebase';
import { COLLECTIONS, commitBatchDeletes } from '../lib/firestoreStore';

async function main() {
  validateEnv();
  const auth = getFirebaseAuth();
  const db = getDb();

  console.log('🌱 Seeding ScamSathi Firebase (Auth + Firestore)...');

  // ── Admin user ─────────────────────────────────────────────────────────────
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@scamsathi.in';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@ScamSathi2026!';

  let adminUid: string;
  try {
    const existing = await auth.getUserByEmail(adminEmail);
    adminUid = existing.uid;
    console.log('ℹ️ Admin user already exists in Firebase Auth');
  } catch {
    const created = await auth.createUser({
      email: adminEmail,
      password: adminPassword,
      displayName: 'ScamSathi Admin',
      emailVerified: true,
    });
    adminUid = created.uid;
    console.log('✅ Admin user created in Firebase Auth');
  }

  await auth.setCustomUserClaims(adminUid, { role: 'ADMIN' });
  const now = new Date();
  await db.collection(COLLECTIONS.USERS).doc(adminUid).set(
    {
      name: 'ScamSathi Admin',
      email: adminEmail,
      preferredLanguage: 'en',
      role: 'ADMIN',
      fontSizeScale: 1.0,
      retentionDays: 90,
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );
  console.log('✅ Admin role & Firestore profile synced');

  // ── Scam patterns ──────────────────────────────────────────────────────────
  const patterns = [
    {
      category: 'OTP_SCAM',
      pattern: 'Share your OTP',
      description: 'Caller or message asks for a One-Time Password (OTP). Legitimate organizations never ask for OTPs.',
      severity: 'HIGH',
    },
    {
      category: 'BANK_IMPERSONATION',
      pattern: 'Your account will be blocked',
      description: 'Message threatens account suspension to create panic and force hasty action.',
      severity: 'HIGH',
    },
    {
      category: 'KYC_SCAM',
      pattern: 'Complete KYC immediately',
      description: 'Fake KYC requests impersonating banks or telecom providers to steal identity data.',
      severity: 'HIGH',
    },
    {
      category: 'REMOTE_ACCESS_SCAM',
      pattern: 'Install AnyDesk / TeamViewer',
      description: 'Scammer asks victim to install remote-access software giving them full phone control.',
      severity: 'HIGH',
    },
    {
      category: 'DIGITAL_ARREST',
      pattern: 'You are under digital arrest',
      description: '"Digital arrest" is not a real legal concept. Police do not arrest people over phone or WhatsApp.',
      severity: 'HIGH',
    },
    {
      category: 'LOTTERY_SCAM',
      pattern: 'You have won a lottery prize',
      description: 'Fake prize notifications that ask for a processing fee before releasing winnings.',
      severity: 'MEDIUM',
    },
    {
      category: 'INVESTMENT_SCAM',
      pattern: 'Guaranteed 40% returns',
      description: 'Investment schemes promising impossibly high returns with zero risk.',
      severity: 'HIGH',
    },
    {
      category: 'JOB_SCAM',
      pattern: 'Work from home earn ₹50,000',
      description: 'Fake job offers requiring a registration or security deposit fee upfront.',
      severity: 'MEDIUM',
    },
    {
      category: 'COURIER_SCAM',
      pattern: 'Your parcel is held at customs',
      description: 'Fake delivery notifications claiming a package requires a customs fee payment.',
      severity: 'MEDIUM',
    },
    {
      category: 'UPI_SCAM',
      pattern: 'Scan this QR to receive money',
      description: 'Scammers send QR codes that actually debit money when scanned — not credit.',
      severity: 'HIGH',
    },
    {
      category: 'FAKE_CUSTOMER_SUPPORT',
      pattern: 'Call our helpline for refund',
      description: 'Fake customer support numbers asking for banking details or remote access.',
      severity: 'HIGH',
    },
    {
      category: 'PHISHING',
      pattern: 'Click to verify your account',
      description: 'Links to fake websites designed to steal login credentials.',
      severity: 'HIGH',
    },
    {
      category: 'ROMANCE_SCAM',
      pattern: 'I love you, please send money',
      description: 'Long-term social engineering to build fake romantic relationships and extract money.',
      severity: 'MEDIUM',
    },
    {
      category: 'LOAN_SCAM',
      pattern: 'Instant loan no documents',
      description: 'Fake loan apps that steal contact data and harass victims after charging upfront fees.',
      severity: 'HIGH',
    },
    {
      category: 'QR_CODE_SCAM',
      pattern: 'Scan QR code to get cashback',
      description: 'QR codes in UPI that initiate payments FROM the victim rather than TO them.',
      severity: 'HIGH',
    },
    {
      category: 'SOCIAL_MEDIA_IMPERSONATION',
      pattern: 'Your friend needs emergency money',
      description: "Scammer hacks or clones a contact's account and asks for urgent money transfers.",
      severity: 'HIGH',
    },
    {
      category: 'MALWARE_APP_SCAM',
      pattern: 'Download this app to claim reward',
      description: 'Malicious APKs disguised as reward or bank apps that steal credentials.',
      severity: 'HIGH',
    },
    {
      category: 'AADHAAR_SCAM',
      pattern: 'Your Aadhaar is linked to illegal activity',
      description: 'Fake government threats linking Aadhaar to crimes to coerce payments or data sharing.',
      severity: 'HIGH',
    },
    {
      category: 'INSURANCE_SCAM',
      pattern: 'Your LIC policy bonus is ready',
      description: 'Fake insurance maturity or bonus claims requiring a processing fee to release funds.',
      severity: 'MEDIUM',
    },
    {
      category: 'ELECTRICITY_SCAM',
      pattern: 'Your electricity will be disconnected tonight',
      description: 'Fake utility disconnect threats asking for immediate payment to a scammer account.',
      severity: 'MEDIUM',
    },
  ];

  const existingPatterns = await db.collection(COLLECTIONS.SCAM_PATTERNS).get();
  await commitBatchDeletes(existingPatterns.docs.map((d) => d.ref));

  const batch = db.batch();
  for (const p of patterns) {
    const id = uuidv4();
    batch.set(db.collection(COLLECTIONS.SCAM_PATTERNS).doc(id), {
      ...p,
      language: 'en',
      createdAt: new Date(),
    });
  }
  await batch.commit();

  console.log(`✅ ${patterns.length} scam patterns seeded`);
  console.log('🎉 Seeding complete!');
}

main().catch((e) => {
  console.error('❌ Seed failed:', e);
  process.exit(1);
});
