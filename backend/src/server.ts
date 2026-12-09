import 'dotenv/config';
import app from './app';
import { validateEnv } from './lib/env';
import { getDb } from './lib/firebase';
import { startRetentionScheduler } from './services/retentionService';

async function main() {
  try {
    const env = validateEnv();
    // Verify Firestore connectivity at startup
    await getDb().listCollections();
    console.log('✅ Firebase Firestore connected');

    startRetentionScheduler();
    console.log('🧹 Daily data-retention scheduler active');

    app.listen(env.PORT, () => {
      console.log(`🚀 ScamSathi API running on http://localhost:${env.PORT}`);
      console.log(`🌍 Environment: ${env.NODE_ENV}`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
}

main();
