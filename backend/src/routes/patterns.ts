import { Router, Request, Response, NextFunction } from 'express';
import { getDb } from '../lib/firebase';
import { COLLECTIONS, toDate } from '../lib/firestoreStore';

const router = Router();

// GET /api/patterns — public, no auth needed (educational content)
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const snap = await getDb().collection(COLLECTIONS.SCAM_PATTERNS).get();
    const patterns = snap.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          category: String(data.category || ''),
          pattern: String(data.pattern || ''),
          description: String(data.description || ''),
          severity: String(data.severity || 'MEDIUM'),
          language: data.language || 'en',
          createdAt: toDate(data.createdAt),
        };
      })
      .sort((a, b) => {
        const catCmp = a.category.localeCompare(b.category);
        return catCmp !== 0 ? catCmp : a.severity.localeCompare(b.severity);
      });

    res.json({ patterns });
  } catch (err) {
    next(err);
  }
});

export default router;
