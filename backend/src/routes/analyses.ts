import { Router, Response, NextFunction } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { getDb } from '../lib/firebase';
import { COLLECTIONS, commitBatchDeletes, toDate } from '../lib/firestoreStore';

const router = Router();

// GET /api/analyses — paginated history for the current user
router.get('/', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));
    const skip = (page - 1) * limit;

    const snap = await getDb()
      .collection(COLLECTIONS.ANALYSES)
      .where('userId', '==', req.user!.userId)
      .get();

    const all = snap.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          userId: data.userId,
          inputType: data.inputType,
          riskLevel: data.riskLevel,
          riskScore: data.riskScore,
          category: data.category ?? null,
          language: data.language || 'en',
          explanation: data.explanation,
          rawInput: data.rawInput ?? null,
          detectedIndicators: Array.isArray(data.detectedIndicators) ? data.detectedIndicators : [],
          createdAt: toDate(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = all.length;
    const analyses = all.slice(skip, skip + limit);

    res.json({ analyses, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/analyses/:id — delete a single analysis (owner only) and its feedback
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const ref = db.collection(COLLECTIONS.ANALYSES).doc(id);
    const snap = await ref.get();

    if (!snap.exists) {
      res.status(404).json({ error: 'Analysis not found' });
      return;
    }
    if (snap.data()!.userId !== req.user!.userId) {
      res.status(403).json({ error: 'Not your analysis' });
      return;
    }

    const feedbackSnap = await db
      .collection(COLLECTIONS.FEEDBACK)
      .where('analysisId', '==', id)
      .get();

    await commitBatchDeletes([ref, ...feedbackSnap.docs.map((d) => d.ref)]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/analyses — delete ALL analyses (and their feedback) for the current user
router.delete('/', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const db = getDb();
    const [analysesSnap, feedbackSnap] = await Promise.all([
      db.collection(COLLECTIONS.ANALYSES).where('userId', '==', req.user!.userId).get(),
      db.collection(COLLECTIONS.FEEDBACK).where('userId', '==', req.user!.userId).get(),
    ]);

    const count = analysesSnap.size;
    await commitBatchDeletes([
      ...analysesSnap.docs.map((d) => d.ref),
      ...feedbackSnap.docs.map((d) => d.ref),
    ]);

    res.json({ message: `Deleted ${count} analyses` });
  } catch (err) {
    next(err);
  }
});

export default router;
