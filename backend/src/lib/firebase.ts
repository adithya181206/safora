import fs from 'fs';
import path from 'path';
import {
  initializeApp,
  getApps,
  cert,
  applicationDefault,
  type App,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

function loadCredential() {
  const serviceAccountPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (serviceAccountPath) {
    const fromCwd = path.resolve(serviceAccountPath);
    const fromBackendRoot = path.resolve(__dirname, '../..', serviceAccountPath);
    const resolved = fs.existsSync(fromCwd) ? fromCwd : fromBackendRoot;
    const raw = fs.readFileSync(resolved, 'utf8');
    const json = JSON.parse(raw) as ServiceAccount;
    return cert(json);
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    return cert({ projectId, clientEmail, privateKey });
  }

  return applicationDefault();
}

function getOrCreateApp(): App {
  const existing = getApps();
  if (existing.length > 0) {
    return existing[0];
  }
  return initializeApp({
    credential: loadCredential(),
    projectId: process.env.FIREBASE_PROJECT_ID || undefined,
  });
}

let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getOrCreateApp());
  }
  return cachedAuth;
}

export function getDb(): Firestore {
  if (!cachedDb) {
    cachedDb = getFirestore(getOrCreateApp());
    cachedDb.settings({ ignoreUndefinedProperties: true });
  }
  return cachedDb;
}
