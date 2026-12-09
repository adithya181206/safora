import { Router, Response, NextFunction } from 'express';
import { requireAuth, requireAdmin, AuthRequest } from '../middleware/auth';
import { getDb } from '../lib/firebase';
import { COLLECTIONS, toDate } from '../lib/firestoreStore';

const router = Router();

// All admin routes require auth + admin role
router.use(requireAuth, requireAdmin);

// GET /api/admin/stats — aggregate metrics only, zero PII
router.get('/stats', async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const db = getDb();
    const [usersSnap, analysesSnap, reportsSnap, feedbackSnap] = await Promise.all([
      db.collection(COLLECTIONS.USERS).get(),
      db.collection(COLLECTIONS.ANALYSES).get(),
      db.collection(COLLECTIONS.SCAM_REPORTS).get(),
      db.collection(COLLECTIONS.FEEDBACK).get(),
    ]);

    const totalUsers = usersSnap.size;
    const totalAnalyses = analysesSnap.size;
    const totalReports = reportsSnap.size;

    const riskCounts: Record<string, number> = {};
    const inputTypeCounts: Record<string, number> = {};
    const categoryCounts: Record<string, number> = {};
    const dailyMap: Record<string, number> = {};
    const weeklyMap: Record<string, number> = {};

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    for (const doc of analysesSnap.docs) {
      const data = doc.data();
      const riskLevel = String(data.riskLevel || 'UNKNOWN');
      const inputType = String(data.inputType || 'UNKNOWN');
      const category = data.category ? String(data.category) : 'UNCATEGORIZED';

      riskCounts[riskLevel] = (riskCounts[riskLevel] || 0) + 1;
      inputTypeCounts[inputType] = (inputTypeCounts[inputType] || 0) + 1;
      categoryCounts[category] = (categoryCounts[category] || 0) + 1;

      const createdAt = toDate(data.createdAt);
      if (createdAt >= sevenDaysAgo) {
        const dayKey = createdAt.toISOString().slice(0, 10);
        dailyMap[dayKey] = (dailyMap[dayKey] || 0) + 1;
      }
      if (createdAt >= thirtyDaysAgo) {
        const d = new Date(createdAt);
        d.setDate(d.getDate() - d.getDay());
        const weekKey = d.toISOString().slice(0, 10);
        weeklyMap[weekKey] = (weeklyMap[weekKey] || 0) + 1;
      }
    }

    const riskDistribution = Object.entries(riskCounts).map(([riskLevel, count]) => ({
      riskLevel,
      _count: { riskLevel: count },
    }));

    const inputTypeDistribution = Object.entries(inputTypeCounts).map(([inputType, count]) => ({
      inputType,
      _count: { inputType: count },
    }));

    const categoryDistribution = Object.entries(categoryCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([category, count]) => ({
        category,
        _count: { category: count },
      }));

    const feedbackCounts: Record<string, { value: boolean | null; count: number }> = {};
    for (const doc of feedbackSnap.docs) {
      const val = doc.data().correctPrediction ?? null;
      const key = String(val);
      if (!feedbackCounts[key]) {
        feedbackCounts[key] = { value: val, count: 0 };
      }
      feedbackCounts[key].count += 1;
    }

    const feedbackStats = Object.values(feedbackCounts).map((entry) => ({
      correctPrediction: entry.value,
      _count: { correctPrediction: entry.count },
    }));

    const recentAnalyses = Object.entries(dailyMap)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const weeklyAnalyses = Object.entries(weeklyMap)
      .map(([week, count]) => ({ week, count }))
      .sort((a, b) => a.week.localeCompare(b.week));

    res.json({
      totalUsers,
      totalAnalyses,
      totalReports,
      riskDistribution,
      inputTypeDistribution,
      categoryDistribution,
      recentAnalyses,
      weeklyAnalyses,
      feedbackStats,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/reports — paginated scam reports (no raw message content)
router.get('/reports', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));
    const skip = (page - 1) * limit;

    const snap = await getDb().collection(COLLECTIONS.SCAM_REPORTS).get();
    const all = snap.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          category: data.category,
          status: data.status,
          createdAt: toDate(data.createdAt),
          language: data.language || 'en',
          messageHash: data.messageHash ?? null,
          urlHash: data.urlHash ?? null,
          description: data.description ?? null,
        };
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = all.length;
    const reports = all.slice(skip, skip + limit);

    res.json({ reports, total, page, limit });
  } catch (err) {
    next(err);
  }
});

export default router;
