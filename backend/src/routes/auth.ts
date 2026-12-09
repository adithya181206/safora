import { Router, Response, NextFunction } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { getDb, getFirebaseAuth } from '../lib/firebase';
import { COLLECTIONS, getOrCreateUserProfile } from '../lib/firestoreStore';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many auth requests, please try again in 15 minutes.' },
});

const syncSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  preferredLanguage: z.enum(['en', 'te']).optional(),
});

// POST /api/auth/sync — called after Firebase Auth registration/sign-in to sync profile fields
router.post('/sync', authLimiter, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const token = authHeader.slice(7).trim();
    const decoded = await getFirebaseAuth().verifyIdToken(token, true);
    const body = syncSchema.parse(req.body);

    const profile = await getOrCreateUserProfile({
      uid: decoded.uid,
      email: decoded.email || '',
      name: body.name || (typeof decoded.name === 'string' ? decoded.name : undefined),
      roleFromClaim: typeof decoded.role === 'string' ? decoded.role : undefined,
    });

    const updates: Record<string, unknown> = {};
    if (body.name && body.name !== profile.name) {
      updates.name = body.name;
    }
    if (body.preferredLanguage && body.preferredLanguage !== profile.preferredLanguage) {
      updates.preferredLanguage = body.preferredLanguage;
    }

    if (Object.keys(updates).length > 0) {
      updates.updatedAt = new Date();
      await getDb().collection(COLLECTIONS.USERS).doc(profile.id).update(updates);
      Object.assign(profile, updates);
    }

    res.json({ user: profile });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed', details: err.errors });
      return;
    }
    res.status(401).json({ error: 'Invalid or expired token' });
  }
});

// GET /api/auth/me
router.get('/me', authLimiter, requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const snap = await getDb().collection(COLLECTIONS.USERS).doc(req.user!.userId).get();
    if (!snap.exists) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const data = snap.data()!;
    res.json({
      user: {
        id: snap.id,
        name: data.name,
        email: data.email,
        preferredLanguage: data.preferredLanguage || 'en',
        role: req.user!.role,
        fontSizeScale: data.fontSizeScale ?? 1.0,
        retentionDays: data.retentionDays ?? 90,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/settings
const settingsSchema = z.object({
  preferredLanguage: z.enum(['en', 'te']).optional(),
  fontSizeScale: z.number().min(0.8).max(2.0).optional(),
  retentionDays: z.number().min(7).max(365).optional(),
});

router.patch('/settings', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const body = settingsSchema.parse(req.body);
    const ref = getDb().collection(COLLECTIONS.USERS).doc(req.user!.userId);
    const updates = { ...body, updatedAt: new Date() };
    await ref.update(updates);

    const updated = await ref.get();
    const data = updated.data()!;
    res.json({
      user: {
        id: updated.id,
        name: data.name,
        email: data.email,
        preferredLanguage: data.preferredLanguage || 'en',
        role: data.role || 'USER',
        fontSizeScale: data.fontSizeScale ?? 1.0,
        retentionDays: data.retentionDays ?? 90,
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed', details: err.errors });
      return;
    }
    next(err);
  }
});

export default router;
