import { useState, useCallback } from 'react';
import { Link2, Sparkles, ShieldAlert, ThumbsUp, ThumbsDown } from 'lucide-react';
import { useLang } from '../context/LangContext';
import api from '../lib/api';
import RiskBadge from '../components/RiskBadge';
import IndicatorCard from '../components/IndicatorCard';
import SlowDownInterstitial from '../components/SlowDownInterstitial';
import ScanResultActions from '../components/ScanResultActions';

interface AnalysisResult {
  analysisId: string | null;
  riskLevel: 'LOW' | 'CAUTION' | 'HIGH';
  riskScore: number;
  category: string;
  indicators: { type: string; severity: 'HIGH' | 'MEDIUM' | 'LOW'; evidence: string; whyItMatters: string; whatToDo: string }[];
  explanation: string;
  couldBeLegitimate: boolean;
  confidence: string;
}

const URL_EXAMPLES = [
  'http://192.168.1.1/sbi-kyc-verify',
  'https://sbi-internet-banking-secure.verify-now.in/login',
  'https://bit.ly/prize-claim-hdfc',
  'https://amazon.in/offers',
];

export default function UrlScanPage() {
  const { t, lang } = useLang();
  const [url, setUrl]               = useState('');
  const [storeHistory, setStore]    = useState(true);
  const [loading, setLoading]       = useState(false);
  const [result, setResult]         = useState<AnalysisResult | null>(null);
  const [error, setError]           = useState('');
  const [showSlow, setShowSlow]     = useState(false);
  const [pendingResult, setPending] = useState<AnalysisResult | null>(null);
  const [feedback, setFeedback]     = useState<'up' | 'down' | null>(null);

  const handleCheck = async () => {
    if (!url.trim()) return;
    setError(''); setResult(null); setFeedback(null); setLoading(true);
    try {
      const { data } = await api.post<AnalysisResult>('/api/analyze/url', {
        url: url.trim(), language: lang, storeHistory,
      });
      if (data.riskLevel === 'HIGH') { setPending(data); setShowSlow(true); }
      else setResult(data);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || (t('error') as string));
    } finally { setLoading(false); }
  };

  const handleSlowDone = useCallback(() => { setShowSlow(false); setResult(pendingResult); setPending(null); }, [pendingResult]);

  const submitFeedback = async (correct: boolean) => {
    if (!result?.analysisId) return;
    setFeedback(correct ? 'up' : 'down');
    try { await api.post('/api/feedback', { analysisId: result.analysisId, correctPrediction: correct }); } catch { /* silent */ }
  };

  const riskBarColor = result ? (result.riskLevel === 'HIGH' ? 'high' : result.riskLevel === 'CAUTION' ? 'caution' : 'low') : 'low';

  return (
    <div className="page">
      {showSlow && <SlowDownInterstitial onDone={handleSlowDone} />}

      <div className="page-header">
        <Link2 size={28} color="var(--color-navy)" />
        <div>
          <h1>{t('urlScanner')}</h1>
          <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem' }}>{t('urlScannerDesc')}</p>
        </div>
      </div>

      {/* Safety notice */}
      <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
        <ShieldAlert size={20} style={{ flexShrink: 0 }} />
        <span>{t('urlWarning')}</span>
      </div>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <label htmlFor="url-input">{t('pasteUrl')}</label>
        <input id="url-input" type="url" className="input" value={url} onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/..." autoCapitalize="none" autoCorrect="off" spellCheck={false} />

        <div style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="text-muted text-small" style={{ alignSelf: 'center' }}>{t('exampleMessage')}:</span>
          {URL_EXAMPLES.map((ex, i) => (
            <button key={i} className="btn btn-ghost btn-sm" style={{ fontSize: '0.75rem', minHeight: 32 }} onClick={() => setUrl(ex)}>
              Example {i + 1}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.75rem' }}>
          <input id="url-store-checkbox" type="checkbox" checked={storeHistory} onChange={(e) => setStore(e.target.checked)} style={{ width: 18, height: 18 }} />
          <label htmlFor="url-store-checkbox" style={{ margin: 0, fontWeight: 400, cursor: 'pointer' }}>{t('saveToHistory')}</label>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleCheck} disabled={loading || !url.trim()} id="scan-url-btn">
            <Sparkles size={18} />
            {loading ? t('checking') : t('checkNow')}
          </button>
          {url && (
            <button className="btn btn-ghost btn-sm" onClick={() => { setUrl(''); setResult(null); setError(''); }}>
              {t('clearMessage')}
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      {result && (
        <div>
          <div className="card card-elevated" style={{ marginBottom: '1rem' }}>
            <h2 style={{ marginBottom: '1rem', fontSize: '1.1rem' }}>{t('resultsTitle')}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
              <RiskBadge level={result.riskLevel} score={result.riskScore} size="lg" />
            </div>
            <div style={{ marginBottom: '0.5rem' }}>
              <div className="row-between text-small" style={{ marginBottom: '0.375rem' }}>
                <span className="text-muted">{t('riskScore')}</span>
                <span style={{ fontWeight: 700 }}>{result.riskScore}/100</span>
              </div>
              <div className="risk-bar-track">
                <div className={`risk-bar-fill ${riskBarColor}`} style={{ width: `${result.riskScore}%` }} />
              </div>
            </div>
            <div style={{ marginTop: '1rem', fontSize: '0.95rem', lineHeight: 1.7, color: 'var(--color-gray-700)', whiteSpace: 'pre-line' }}>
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

          {result.indicators.length > 0 && (
            <div style={{ marginBottom: '1rem' }}>
              <h3 style={{ marginBottom: '0.75rem', fontSize: '1rem' }}>{t('detectedIndicators')}</h3>
              {result.indicators.map((ind) => <IndicatorCard key={ind.type} indicator={ind} />)}
            </div>
          )}

          {result.indicators.length === 0 && (
            <div className="alert alert-info">{t('noIndicators')}</div>
          )}

          {result.couldBeLegitimate && (
            <div className="alert alert-warning" style={{ marginBottom: '1rem' }}>
              <div>
                <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{t('couldBeLegitimate')}</div>
                <div style={{ fontSize: '0.9rem' }}>{t('couldBeLegitimateHint')}</div>
              </div>
            </div>
          )}

          {result.analysisId && (
            <div className="card" style={{ textAlign: 'center' }}>
              <div style={{ fontWeight: 600, marginBottom: '0.75rem', fontSize: '0.95rem' }}>{t('wasThisHelpful')}</div>
              {feedback ? (
                <div className="alert alert-success" style={{ display: 'inline-flex' }}>{t('feedbackThanks')}</div>
              ) : (
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => submitFeedback(true)}><ThumbsUp size={16} /> {t('yesAccurate')}</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => submitFeedback(false)}><ThumbsDown size={16} /> {t('noInaccurate')}</button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
