import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { getDb } from '../lib/firebase';
import { COLLECTIONS, toDate } from '../lib/firestoreStore';

const router = Router();

const MAX_CONTACTS = 5;

const contactSchema = z.object({
  name: z.string().min(1).max(100),
  phone: z.string().min(6).max(20).regex(/^[+\d\s\-()]+$/, 'Invalid phone number'),
  relationship: z.string().min(1).max(50),
});

// GET /api/trusted-contacts
router.get('/', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const snap = await getDb()
      .collection(COLLECTIONS.TRUSTED_CONTACTS)
      .where('userId', '==', req.user!.userId)
      .get();

    const contacts = snap.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          userId: data.userId,
          name: data.name,
          phone: data.phone,
          relationship: data.relationship,
          createdAt: toDate(data.createdAt),
        };
      })
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    res.json({ contacts });
  } catch (err) {
    next(err);
  }
});

// POST /api/trusted-contacts
router.post('/', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const body = contactSchema.parse(req.body);
    const col = getDb().collection(COLLECTIONS.TRUSTED_CONTACTS);

    const existing = await col.where('userId', '==', req.user!.userId).get();
    if (existing.size >= MAX_CONTACTS) {
      res.status(400).json({ error: `You can have at most ${MAX_CONTACTS} trusted contacts.` });
      return;
    }

    const id = uuidv4();
    const contact = {
      id,
      userId: req.user!.userId,
      name: body.name,
      phone: body.phone,
      relationship: body.relationship,
      createdAt: new Date(),
    };

    await col.doc(id).set(contact);
    res.status(201).json({ contact });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed', details: err.errors });
      return;
    }
    next(err);
  }
});

// DELETE /api/trusted-contacts/:id
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const ref = getDb().collection(COLLECTIONS.TRUSTED_CONTACTS).doc(id);
    const snap = await ref.get();

    if (!snap.exists || snap.data()!.userId !== req.user!.userId) {
      res.status(404).json({ error: 'Contact not found' });
      return;
    }

    await ref.delete();
    res.json({ message: 'Contact removed' });
  } catch (err) {
    next(err);
  }
});

export default router;
