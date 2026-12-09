import { useState, useCallback, useRef } from 'react';
import { MessageSquare, Sparkles, ChevronDown, ChevronUp, ThumbsUp, ThumbsDown, ImagePlus } from 'lucide-react';
import { recognize } from 'tesseract.js';
import { useLang } from '../context/LangContext';
import api from '../lib/api';
import RiskBadge from '../components/RiskBadge';
import IndicatorCard from '../components/IndicatorCard';
import SlowDownInterstitial from '../components/SlowDownInterstitial';
import ScanResultActions from '../components/ScanResultActions';

const EXAMPLES = [
  'Your SBI account will be blocked today. Complete KYC immediately: bit.ly/kyc-update',
  'Congratulations! You have won ₹50,000 in our lucky draw. Share your OTP to claim.',
  'You are under digital arrest. Do not leave your home. Call this officer: 9XXXXXXXXX',
  'Install AnyDesk on your phone. Our technician will help resolve your account issue.',
];

interface AnalysisResult {
  analysisId: string | null;
  riskLevel: 'LOW' | 'CAUTION' | 'HIGH';
  riskScore: number;
  category: string;
  indicators: { type: string; severity: 'HIGH' | 'MEDIUM' | 'LOW'; evidence: string; whyItMatters: string; whatToDo: string }[];
  explanation: string;
  couldBeLegitimate: boolean;
  confidence: string;
  detectionMode?: 'HYBRID_AI' | 'RULE_FALLBACK';
}

export default function MessageScanPage() {
  const { t, lang } = useLang();
  const [text, setText] = useState('');
  const [storeHistory, setStore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState('');
  const [showSlow, setShowSlow] = useState(false);
  const [pendingResult, setPending] = useState<AnalysisResult | null>(null);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const [showVerify, setShowVerify] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const analyzeText = useCallback(
    async (input: string) => {
      if (!input.trim()) return;
      setError('');
      setResult(null);
      setFeedback(null);
      setLoading(true);
      try {
        const { data } = await api.post<AnalysisResult>('/api/analyze/message', {
          text: input.trim(),
          language: lang,
          storeHistory,
        });
        if (data.riskLevel === 'HIGH') {
          setPending(data);
          setShowSlow(true);
        } else {
          setResult(data);
        }
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
        setError(msg || (t('error') as string));
      } finally {
        setLoading(false);
      }
    },
    [lang, storeHistory, t]
  );

  const handleCheck = () => {
    void analyzeText(text);
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setResult(null);
    setOcrProgress(0);

    try {
      const {
        data: { text: extractedText },
      } = await recognize(file, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });

      const cleaned = extractedText.trim();
      setOcrProgress(null);

      if (!cleaned) {
        setError('Could not read any text from this screenshot. Please try a clearer image or paste the message.');
        return;
      }

      setText(cleaned);
      await analyzeText(cleaned);
    } catch {
      setOcrProgress(null);
      setError('Failed to scan screenshot locally. Please paste the message text manually.');
    }
  };

  const handleSlowDone = useCallback(() => {
    setShowSlow(false);
    setResult(pendingResult);
    setPending(null);
  }, [pendingResult]);

  const submitFeedback = async (correct: boolean) => {
    if (!result?.analysisId) return;
    setFeedback(correct ? 'up' : 'down');
    try {
      await api.post('/api/feedback', { analysisId: result.analysisId, correctPrediction: correct });
    } catch {
      /* silent */
    }
  };

  const riskBarColor = result
    ? result.riskLevel === 'HIGH'
      ? 'high'
      : result.riskLevel === 'CAUTION'
      ? 'caution'
      : 'low'
    : 'low';

  return (
    <div className="page">
      {showSlow && <SlowDownInterstitial onDone={handleSlowDone} />}

      <div className="page-header">
        <MessageSquare size={28} color="var(--color-navy)" />
        <div>
          <h1>{t('messageScanner')}</h1>
          <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem' }}>
            {t('messageScannerDesc')}
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="row-between" style={{ marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <label htmlFor="message-input" style={{ margin: 0 }}>
            {t('pasteMessage')}
          </label>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleScreenshotUpload}
              style={{ display: 'none' }}
              id="screenshot-file-input"
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={ocrProgress !== null || loading}
              id="upload-screenshot-btn"
            >
              <ImagePlus size={16} />
              {ocrProgress !== null
                ? `Reading Screenshot (${ocrProgress}%)`
                : lang === 'te'
                ? 'స్క్రీన్‌షాట్ అప్‌లోడ్'
                : 'Upload Screenshot'}
            </button>
          </div>
        </div>

        <textarea
          id="message-input"
          className="input textarea"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('pasteMessage') as string}
          aria-describedby="message-hint"
        />
        <div id="message-hint" className="text-muted text-small" style={{ marginTop: '0.375rem' }}>
          Your message is analysed and then discarded. Screenshots are read locally on your device and never uploaded.
        </div>

        {/* Example picker */}
        <div style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="text-muted text-small" style={{ alignSelf: 'center' }}>
            {t('exampleMessage')}:
          </span>
          {EXAMPLES.map((ex, i) => (
            <button
              key={i}
              className="btn btn-ghost btn-sm"
              style={{ fontSize: '0.75rem', minHeight: 32 }}
              onClick={() => setText(ex)}
            >
              Example {i + 1}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.75rem' }}>
          <input
            id="store-history-checkbox"
            type="checkbox"
            checked={storeHistory}
            onChange={(e) => setStore(e.target.checked)}
            style={{ width: 18, height: 18, cursor: 'pointer' }}
          />
          <label htmlFor="store-history-checkbox" style={{ margin: 0, fontWeight: 400, cursor: 'pointer' }}>
            {t('saveToHistory')}
          </label>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
          <button
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={handleCheck}
            disabled={loading || ocrProgress !== null || !text.trim()}
            id="scan-message-btn"
          >
            <Sparkles size={18} />
            {loading ? t('checking') : t('checkNow')}
          </button>
          {text && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setText('');
                setResult(null);
                setError('');
              }}
            >
              {t('clearMessage')}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {result && (
        <div>
          {/* Risk summary */}
          <div className="card card-elevated" style={{ marginBottom: '1rem' }}>
            <div className="row-between" style={{ marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{t('resultsTitle')}</h2>
              {result.detectionMode === 'HYBRID_AI' && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '0.25rem 0.65rem',
                    borderRadius: '999px',
                    backgroundColor: '#ede9fe',
                    color: '#4338ca',
                  }}
                >
                  ✨ AI + Rules Verified
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
              <RiskBadge level={result.riskLevel} score={result.riskScore} size="lg" />
              <span className="text-muted text-small">{result.category.replace(/_/g, ' ')}</span>
            </div>

            {/* Score bar */}
            <div style={{ marginBottom: '0.5rem' }}>
              <div className="row-between text-small" style={{ marginBottom: '0.375rem' }}>
                <span className="text-muted">{t('riskScore')}</span>
                <span style={{ fontWeight: 700 }}>{result.riskScore}/100</span>
              </div>
              <div className="risk-bar-track">
                <div className={`risk-bar-fill ${riskBarColor}`} style={{ width: `${result.riskScore}%` }} />
              </div>
            </div>

            <div
              style={{
                marginTop: '1rem',
                fontSize: '0.95rem',
                lineHeight: 1.7,
                color: 'var(--color-gray-700)',
                whiteSpace: 'pre-line',
              }}
            >
              {result.explanation}
            </div>

            <ScanResultActions
              riskLevel={result.riskLevel}
              riskScore={result.riskScore}
              category={result.category}
              explanation={result.explanation}
              indicators={result.indicators}
            />
          </div>

          {/* Indicators */}
          {result.indicators.length > 0 && (
            <div style={{ marginBottom: '1rem' }}>
              <h3 style={{ marginBottom: '0.75rem', fontSize: '1rem' }}>{t('detectedIndicators')}</h3>
              {result.indicators.map((ind) => (
                <IndicatorCard key={ind.type} indicator={ind} />
              ))}
            </div>
          )}

          {/* Verify independently */}
          <div className="card" style={{ marginBottom: '1rem' }}>
            <button
              className="row-between"
              style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              onClick={() => setShowVerify((s) => !s)}
              aria-expanded={showVerify}
            >
              <h3 style={{ margin: 0, fontSize: '1rem' }}>{t('verifyIndependently')}</h3>
              {showVerify ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {showVerify && (
              <ol style={{ marginTop: '0.75rem', paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {(t('verifySteps') as unknown as string[]).map((step: string, i: number) => (
                  <li key={i} style={{ fontSize: '0.9rem', lineHeight: 1.6 }}>
                    {step}
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Could be legitimate */}
          {result.couldBeLegitimate && (
            <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
              <div>
                <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{t('couldBeLegitimate')}</div>
                <div style={{ fontSize: '0.9rem' }}>{t('couldBeLegitimateHint')}</div>
              </div>
            </div>
          )}

          {/* Feedback */}
          {result.analysisId && (
            <div className="card" style={{ textAlign: 'center' }}>
              <div style={{ fontWeight: 600, marginBottom: '0.75rem', fontSize: '0.95rem' }}>{t('wasThisHelpful')}</div>
              {feedback ? (
                <div className="alert alert-success" style={{ display: 'inline-flex', marginBottom: 0 }}>
                  {t('feedbackThanks')}
                </div>
              ) : (
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => submitFeedback(true)} id="feedback-yes-btn">
                    <ThumbsUp size={16} /> {t('yesAccurate')}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => submitFeedback(false)} id="feedback-no-btn">
                    <ThumbsDown size={16} /> {t('noInaccurate')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
