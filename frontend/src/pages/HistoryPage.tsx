import { useState, useEffect } from 'react';
import { History, Trash2, Trash, ChevronRight } from 'lucide-react';
import { useLang } from '../context/LangContext';
import api from '../lib/api';
import RiskBadge from '../components/RiskBadge';

interface Analysis {
  id: string;
  inputType: string;
  riskLevel: 'LOW' | 'CAUTION' | 'HIGH';
  riskScore: number;
  category: string;
  explanation: string;
  createdAt: string;
  detectedIndicators: { indicatorType: string; severity: string; evidence: string }[];
}

export default function HistoryPage() {
  const { t } = useLang();
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading]   = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError]       = useState('');

  useEffect(() => {
    api.get<{ analyses: Analysis[] }>('/api/analyses')
      .then(({ data }) => setAnalyses(data.analyses))
      .catch(() => setError(t('error') as string))
      .finally(() => setLoading(false));
  }, [t]);

  const deleteOne = async (id: string) => {
    try {
      await api.delete(`/api/analyses/${id}`);
      setAnalyses((a) => a.filter((x) => x.id !== id));
    } catch { setError(t('error') as string); }
  };

  const deleteAll = async () => {
    if (!window.confirm(t('deleteConfirm') as string)) return;
    try {
      await api.delete('/api/analyses');
      setAnalyses([]);
    } catch { setError(t('error') as string); }
  };

  const inputLabel: Record<string, string> = {
    MESSAGE: 'Message', URL: 'Link', CALL: 'Call', SCREENSHOT: 'Screenshot', VOICE: 'Voice',
  };

  if (loading) return <div className="page" style={{ textAlign: 'center', paddingTop: '3rem' }}><div className="spinner" /></div>;

  return (
    <div className="page">
      <div className="page-header">
        <History size={28} color="var(--color-navy)" />
        <div>
          <h1>{t('historyTitle')}</h1>
          <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem' }}>Your past safety checks</p>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {analyses.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 1.5rem', color: 'var(--color-gray-400)' }}>
          <History size={48} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
          <p>{t('historyEmpty')}</p>
        </div>
      ) : (
        <>
          <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-danger btn-sm" onClick={deleteAll} id="delete-all-history-btn">
              <Trash size={16} /> {t('deleteAll')}
            </button>
          </div>

          <div className="stack">
            {analyses.map((a) => (
              <div key={a.id} className="card" style={{ padding: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <div style={{ flex: 1 }}>
                    <div className="row-between" style={{ marginBottom: '0.375rem', flexWrap: 'wrap', gap: '0.375rem' }}>
                      <RiskBadge level={a.riskLevel} score={a.riskScore} size="sm" />
                      <span className="text-muted text-small">{inputLabel[a.inputType] || a.inputType}</span>
                    </div>
                    <div className="text-small text-muted">
                      {new Date(a.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                    {a.category && (
                      <div className="text-small" style={{ marginTop: '0.25rem', color: 'var(--color-gray-700)' }}>
                        {a.category.replace(/_/g, ' ')}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ minHeight: 36, padding: '0 0.625rem' }}
                      onClick={() => setExpanded(expanded === a.id ? null : a.id)}
                      aria-expanded={expanded === a.id}
                    >
                      <ChevronRight size={16} style={{ transform: expanded === a.id ? 'rotate(90deg)' : 'none', transition: '200ms' }} />
                    </button>
                    <button className="btn btn-ghost btn-sm" style={{ minHeight: 36, padding: '0 0.625rem', color: 'var(--color-red)' }}
                      onClick={() => deleteOne(a.id)} aria-label="Delete this check">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {expanded === a.id && (
                  <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--color-gray-100)' }}>
                    <div style={{ fontSize: '0.9rem', lineHeight: 1.6, color: 'var(--color-gray-700)', whiteSpace: 'pre-line', marginBottom: '0.5rem' }}>
                      {a.explanation}
                    </div>
                    {a.detectedIndicators.map((ind) => (
                      <div key={ind.indicatorType} className="text-small" style={{ padding: '0.25rem 0', borderBottom: '1px solid var(--color-gray-100)' }}>
                        <span style={{ fontWeight: 600 }}>{ind.indicatorType.replace(/_/g, ' ')}</span>
                        {' — '}{ind.evidence}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
