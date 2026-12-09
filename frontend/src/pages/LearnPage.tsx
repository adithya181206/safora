import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Search, ShieldAlert, Volume2 } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { LESSONS } from '../data/lessons';
import api from '../lib/api';

interface ScamPattern {
  id: string;
  category: string;
  pattern: string;
  description: string;
  severity: string;
  language: string;
}

export default function LearnPage() {
  const { t, lang } = useLang();
  const [patterns, setPatterns] = useState<ScamPattern[]>([]);
  const [loadingPatterns, setLoadingPatterns] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get<{ patterns: ScamPattern[] }>('/api/patterns')
      .then(({ data }) => {
        if (active) setPatterns(data.patterns || []);
      })
      .catch(() => {
        if (active) setPatterns([]);
      })
      .finally(() => {
        if (active) setLoadingPatterns(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredPatterns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patterns;
    return patterns.filter(
      (p) =>
        p.category.toLowerCase().includes(q) ||
        p.pattern.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [patterns, searchQuery]);

  return (
    <div className="page">
      <div className="page-header">
        <BookOpen size={28} color="var(--color-navy)" />
        <div>
          <h1>{t('learnTitle')}</h1>
          <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem' }}>
            {t('learnDesc')}
          </p>
        </div>
      </div>

      <div className="stack">
        {LESSONS.map((lesson) => {
          const title = lang === 'te' ? lesson.titleTe : lesson.titleEn;
          const desc = lang === 'te' ? lesson.descTe : lesson.descEn;
          return (
            <Link key={lesson.id} to={`/learn/${lesson.id}`} className="lesson-card" id={`lesson-${lesson.id}`}>
              <div className="lesson-icon" style={{ background: lesson.bg, color: lesson.color }}>
                {lesson.emoji}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, marginBottom: '0.375rem' }}>{title}</div>
                <div className="text-muted text-small" style={{ lineHeight: 1.5 }}>
                  {desc.slice(0, 90)}
                  {desc.length > 90 ? '…' : ''}
                </div>
              </div>
              <Volume2 size={20} color="var(--color-gray-400)" style={{ flexShrink: 0 }} aria-hidden="true" />
            </Link>
          );
        })}
      </div>

      {/* Common Indian Scam Patterns (wired to GET /api/patterns) */}
      <div className="card" style={{ marginTop: '1.5rem' }}>
        <div className="row" style={{ marginBottom: '0.75rem' }}>
          <ShieldAlert size={22} color="var(--color-navy)" />
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
              {lang === 'te' ? 'భారతదేశంలో సాధారణ మోసపు నమూనాలు' : 'Common Indian Scam Patterns'}
            </h2>
            <p className="text-muted text-small" style={{ margin: 0 }}>
              {lang === 'te'
                ? 'మోసగాళ్ళు తరచుగా ఉపయోగించే పదజాలం మరియు ఎత్తుగడలను వెతకండి.'
                : 'Search real phrases and tactics commonly used by scammers across India.'}
            </p>
          </div>
        </div>

        <div style={{ position: 'relative', marginBottom: '1rem' }}>
          <Search
            size={18}
            color="var(--color-gray-400)"
            style={{ position: 'absolute', left: '0.875rem', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="search"
            className="input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'te' ? 'ఉదా. OTP, KYC, AnyDesk, Digital arrest...' : 'Search e.g. OTP, KYC, AnyDesk, digital arrest...'}
            aria-label="Search common Indian scam patterns"
            style={{ paddingLeft: '2.5rem' }}
          />
        </div>

        {loadingPatterns ? (
          <div className="text-muted text-small">{t('loading')}</div>
        ) : filteredPatterns.length === 0 ? (
          <div className="text-muted text-small">No matching scam patterns found.</div>
        ) : (
          <div className="stack" style={{ gap: '0.625rem' }}>
            {filteredPatterns.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '0.85rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-gray-200)',
                  background: 'var(--color-gray-50)',
                }}
              >
                <div className="row-between" style={{ marginBottom: '0.25rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <strong style={{ fontSize: '0.925rem', color: 'var(--color-navy)' }}>"{item.pattern}"</strong>
                  <span className={`badge ${item.severity === 'HIGH' ? 'badge-high' : 'badge-caution'}`} style={{ fontSize: '0.72rem' }}>
                    {item.category.replace(/_/g, ' ')}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-gray-700)', lineHeight: 1.5 }}>
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>🎮</div>
        <h3 style={{ marginBottom: '0.5rem' }}>{t('simulateTitle')}</h3>
        <p className="text-muted text-small" style={{ marginBottom: '1rem' }}>
          {t('simulateDesc')}
        </p>
        <Link to="/simulate" className="btn btn-primary" style={{ textDecoration: 'none' }}>
          Start Practice
        </Link>
      </div>
    </div>
  );
}
