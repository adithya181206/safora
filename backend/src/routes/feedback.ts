import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { getDb } from '../lib/firebase';
import { COLLECTIONS, toDate } from '../lib/firestoreStore';

const router = Router();

const feedbackSchema = z.object({
  analysisId: z.string().min(1).max(128),
  correctPrediction: z.boolean().optional(),
  comment: z.string().max(500).optional(),
});

// POST /api/feedback
router.post('/', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const body = feedbackSchema.parse(req.body);
    const db = getDb();

    // Verify the analysis belongs to this user
    const analysisSnap = await db.collection(COLLECTIONS.ANALYSES).doc(body.analysisId).get();
    if (!analysisSnap.exists || analysisSnap.data()!.userId !== req.user!.userId) {
      res.status(404).json({ error: 'Analysis not found' });
      return;
    }

    // Upsert — one feedback per analysis per user
    const existingSnap = await db
      .collection(COLLECTIONS.FEEDBACK)
      .where('analysisId', '==', body.analysisId)
      .where('userId', '==', req.user!.userId)
      .limit(1)
      .get();

    let feedback;
    if (!existingSnap.empty) {
      const doc = existingSnap.docs[0];
      const existingData = doc.data();
      await doc.ref.update({
        correctPrediction: body.correctPrediction ?? null,
        comment: body.comment ?? null,
      });
      feedback = {
        id: doc.id,
        analysisId: body.analysisId,
        userId: req.user!.userId,
        correctPrediction: body.correctPrediction ?? null,
        comment: body.comment ?? null,
        createdAt: toDate(existingData.createdAt),
      };
    } else {
      const id = uuidv4();
      feedback = {
        id,
        analysisId: body.analysisId,
        userId: req.user!.userId,
        correctPrediction: body.correctPrediction ?? null,
        comment: body.comment ?? null,
        createdAt: new Date(),
      };
      await db.collection(COLLECTIONS.FEEDBACK).doc(id).set(feedback);
    }

    res.status(201).json({ feedback });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed', details: err.errors });
      return;
    }
    next(err);
  }
});

export default router;
