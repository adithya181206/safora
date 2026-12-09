import { Router, Response, NextFunction } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth, AuthRequest } from '../middleware/auth';
import {
  detectMessageHybrid,
  detectUrl,
  type DetectionResult,
} from '../services/detectionEngine';
import { checkIncomingCaller } from '../services/callerCheckService';
import { truncateEvidence } from '../services/redactionService';
import { getDb } from '../lib/firebase';
import { COLLECTIONS, type SupportedLanguage } from '../lib/firestoreStore';

const router = Router();

const analysisLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many analysis requests. Please wait a minute.' },
});

const callAnalysisLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many live call checks. Please pause briefly.' },
});

async function saveAnalysisRecord(params: {
  userId: string;
  inputType: 'MESSAGE' | 'CALL' | 'URL';
  language: SupportedLanguage;
  result: DetectionResult;
}): Promise<string> {
  const id = uuidv4();
  const detectedIndicators = params.result.indicators.map((ind) => ({
    id: uuidv4(),
    indicatorType: ind.type,
    severity: ind.severity,
    evidence: truncateEvidence(ind.evidence),
  }));

  await getDb().collection(COLLECTIONS.ANALYSES).doc(id).set({
    userId: params.userId,
    inputType: params.inputType,
    riskLevel: params.result.riskLevel,
    riskScore: params.result.riskScore,
    category: params.result.category,
    language: params.language,
    explanation: params.result.explanation,
    rawInput: null,
    detectedIndicators,
    createdAt: new Date(),
  });

  return id;
}

// ── POST /api/analyze/caller-check — Classify incoming number ─────────────────
const callerCheckSchema = z.object({
  phoneNumber: z.string().min(1).max(50),
});

router.post(
  '/caller-check',
  requireAuth,
  callAnalysisLimiter,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const body = callerCheckSchema.parse(req.body);
      const result = await checkIncomingCaller(req.user!.userId, body.phoneNumber);
      res.json(result);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: err.errors });
        return;
      }
      next(err);
    }
  }
);

// ── POST /api/analyze/message ─────────────────────────────────────────────────
const messageSchema = z.object({
  text: z.string().min(1).max(10000),
  language: z.enum(['en', 'te']).default('en'),
  storeHistory: z.boolean().default(true),
});

router.post(
  '/message',
  requireAuth,
  analysisLimiter,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const body = messageSchema.parse(req.body);
      const result = await detectMessageHybrid(body.text, {
        language: body.language,
        contextType: 'MESSAGE',
      });

      const analysisId =
        body.storeHistory && req.user
          ? await saveAnalysisRecord({
              userId: req.user.userId,
              inputType: 'MESSAGE',
              language: body.language,
              result,
            })
          : null;

      res.json({
        analysisId,
        riskLevel: result.riskLevel,
        riskScore: result.riskScore,
        category: result.category,
        indicators: result.indicators,
        explanation: result.explanation,
        couldBeLegitimate: result.couldBeLegitimate,
        confidence: result.confidence,
        detectionMode: result.detectionMode,
        aiDetails: result.aiDetails,
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: err.errors });
        return;
      }
      next(err);
    }
  }
);

// ── POST /api/analyze/call ────────────────────────────────────────────────────
const callSchema = z.object({
  text: z.string().min(1).max(20000),
  callerNumber: z.string().max(50).optional(),
  language: z.enum(['en', 'te']).default('en'),
  storeHistory: z.boolean().default(true),
});

router.post(
  '/call',
  requireAuth,
  callAnalysisLimiter,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const body = callSchema.parse(req.body);
      const result = await detectMessageHybrid(body.text, {
        language: body.language,
        contextType: 'CALL',
      });

      let callGuidance = '';
      if (result.riskLevel === 'HIGH') {
        callGuidance =
          '🚨 DANGER: Disconnect this call immediately. Never share OTPs, passwords, or approve UPI requests on call. Legitimate authorities do not arrest or freeze bank accounts over phone or video call.';
      } else if (result.riskLevel === 'CAUTION') {
        callGuidance =
          '⚠️ CAUTION: High-pressure or urgent language detected. Do not make payments or install any remote software. Verify by contacting official support independently.';
      } else {
        callGuidance =
          '✅ No immediate high-risk scam triggers identified in this conversation snippet. However, always remain vigilant: never share OTPs or financial PINs with anyone on call.';
      }

      const analysisId =
        body.storeHistory && req.user
          ? await saveAnalysisRecord({
              userId: req.user.userId,
              inputType: 'CALL',
              language: body.language,
              result,
            })
          : null;

      res.json({
        analysisId,
        riskLevel: result.riskLevel,
        riskScore: result.riskScore,
        category: result.category,
        indicators: result.indicators,
        explanation: result.explanation,
        couldBeLegitimate: result.couldBeLegitimate,
        confidence: result.confidence,
        callGuidance,
        complaintRecommended: result.riskLevel === 'HIGH' || result.riskLevel === 'CAUTION',
        detectionMode: result.detectionMode,
        aiDetails: result.aiDetails,
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: err.errors });
        return;
      }
      next(err);
    }
  }
);

// ── POST /api/analyze/url ─────────────────────────────────────────────────────
const urlSchema = z.object({
  url: z.string().min(1).max(2048),
  language: z.enum(['en', 'te']).default('en'),
  storeHistory: z.boolean().default(true),
});

router.post(
  '/url',
  requireAuth,
  analysisLimiter,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const body = urlSchema.parse(req.body);
      const result = detectUrl(body.url);

      const analysisId =
        body.storeHistory && req.user
          ? await saveAnalysisRecord({
              userId: req.user.userId,
              inputType: 'URL',
              language: body.language,
              result,
            })
          : null;

      res.json({
        analysisId,
        riskLevel: result.riskLevel,
        riskScore: result.riskScore,
        category: result.category,
        indicators: result.indicators,
        explanation: result.explanation,
        couldBeLegitimate: result.couldBeLegitimate,
        confidence: result.confidence,
        detectionMode: result.detectionMode,
        aiDetails: result.aiDetails,
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ error: 'Validation failed', details: err.errors });
        return;
      }
      next(err);
    }
  }
);

export default router;
