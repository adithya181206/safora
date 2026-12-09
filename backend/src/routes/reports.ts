import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { redact } from '../services/redactionService';
import { getDb } from '../lib/firebase';
import { COLLECTIONS, toDate } from '../lib/firestoreStore';

const router = Router();

// ── POST /api/reports — Register a fraud complaint / scam report ─────────────
const reportSchema = z.object({
  category: z.string().min(2).max(100),
  callerNumber: z.string().max(50).optional(),
  description: z.string().max(5000).optional(),
  evidenceSummary: z.string().max(5000).optional(),
  transcript: z.string().max(20000).optional(),
  language: z.enum(['en', 'te']).default('en'),
});

router.post('/', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const body = reportSchema.parse(req.body);
    const userId = req.user!.userId;

    const contentToHash = body.transcript || body.callerNumber || body.description || '';
    const messageHash = contentToHash
      ? crypto.createHash('sha256').update(contentToHash).digest('hex')
      : null;

    const cleanDescription = body.description ? redact(body.description) : null;
    const cleanEvidence = body.evidenceSummary ? redact(body.evidenceSummary) : null;

    const fullDescription = [
      body.callerNumber ? `Reported Caller: ${body.callerNumber}` : null,
      cleanEvidence ? `Indicators: ${cleanEvidence}` : null,
      cleanDescription ? `Notes: ${cleanDescription}` : null,
    ]
      .filter(Boolean)
      .join('\n\n');

    const id = uuidv4();
    const createdAt = new Date();
    const report = {
      id,
      userId,
      category: body.category,
      messageHash,
      urlHash: null,
      description: fullDescription || 'Suspicious fraud call reported by user',
      language: body.language,
      status: 'REGISTERED',
      createdAt,
    };

    await getDb().collection(COLLECTIONS.SCAM_REPORTS).doc(id).set(report);

    const complaintRef = `CYBER-${createdAt.getFullYear()}-CALL-${id.slice(0, 6).toUpperCase()}`;

    res.status(201).json({
      success: true,
      reportId: id,
      complaintRef,
      category: report.category,
      status: report.status,
      createdAt,
      instructions: [
        'Your fraud complaint has been registered in the ScamSathi National Incident Registry.',
        'If financial fraud occurred, immediately call the National Cybercrime Helpline 1930.',
        'Contact your bank directly to freeze any affected accounts or UPI IDs.',
      ],
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed', details: err.errors });
      return;
    }
    next(err);
  }
});

// ── GET /api/reports/my — Get all complaints registered by the current user ───
router.get('/my', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const snap = await getDb()
      .collection(COLLECTIONS.SCAM_REPORTS)
      .where('userId', '==', userId)
      .get();

    const reports = snap.docs
      .map((doc) => {
        const data = doc.data();
        const createdAt = toDate(data.createdAt);
        return {
          id: doc.id,
          category: data.category,
          description: data.description ?? null,
          status: data.status,
          language: data.language || 'en',
          createdAt,
          complaintRef: `CYBER-${createdAt.getFullYear()}-CALL-${doc.id.slice(0, 6).toUpperCase()}`,
        };
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    res.json({ reports });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/reports/:id — Get details of a single report ─────────────────────
router.get('/:id', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const snap = await getDb().collection(COLLECTIONS.SCAM_REPORTS).doc(req.params.id).get();

    if (!snap.exists) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }

    const data = snap.data()!;
    if (data.userId !== userId && req.user!.role !== 'ADMIN') {
      res.status(404).json({ error: 'Report not found' });
      return;
    }

    const createdAt = toDate(data.createdAt);
    const complaintRef = `CYBER-${createdAt.getFullYear()}-CALL-${snap.id.slice(0, 6).toUpperCase()}`;

    res.json({
      id: snap.id,
      ...data,
      createdAt,
      complaintRef,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
