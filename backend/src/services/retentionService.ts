import cron, { type ScheduledTask } from 'node-cron';
import { getDb } from '../lib/firebase';
import { COLLECTIONS, commitBatchDeletes, toDate } from '../lib/firestoreStore';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Deletes Analysis records older than each user's configured retentionDays
 * (7–365 days). Never logs PII.
 */
export async function purgeExpiredAnalyses(now = new Date()): Promise<number> {
  const db = getDb();
  const usersSnap = await db.collection(COLLECTIONS.USERS).get();
  let totalDeleted = 0;

  for (const userDoc of usersSnap.docs) {
    const userData = userDoc.data();
    const days = Math.max(7, Math.min(365, Number(userData.retentionDays) || 90));
    const cutoff = new Date(now.getTime() - days * MS_PER_DAY);

    const analysesSnap = await db
      .collection(COLLECTIONS.ANALYSES)
      .where('userId', '==', userDoc.id)
      .get();

    const expiredRefs = analysesSnap.docs
      .filter((doc) => toDate(doc.data().createdAt) < cutoff)
      .map((doc) => doc.ref);

    if (expiredRefs.length > 0) {
      totalDeleted += await commitBatchDeletes(expiredRefs);
    }
  }

  return totalDeleted;
}

/**
 * Starts the daily retention cleanup cron job (runs every day at 02:00 server time).
 */
export function startRetentionScheduler(): ScheduledTask {
  return cron.schedule('0 2 * * *', async () => {
    try {
      const deleted = await purgeExpiredAnalyses();
      if (deleted > 0) {
        console.log(`🧹 Retention cleanup removed ${deleted} expired analysis record(s).`);
      }
    } catch (err) {
      console.error('❌ Retention cleanup failed:', err);
    }
  });
}
