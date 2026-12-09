import { Request, Response, NextFunction } from 'express';
import { getFirebaseAuth } from '../lib/firebase';
import { getOrCreateUserProfile, type UserRole } from '../lib/firestoreStore';

export interface AuthUser {
  userId: string;
  email: string;
  role: UserRole;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const decoded = await getFirebaseAuth().verifyIdToken(token, true);
    const profile = await getOrCreateUserProfile({
      uid: decoded.uid,
      email: decoded.email || '',
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
      roleFromClaim: typeof decoded.role === 'string' ? decoded.role : undefined,
    });

    req.user = {
      userId: profile.id,
      email: profile.email,
      role: profile.role,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  next();
}
