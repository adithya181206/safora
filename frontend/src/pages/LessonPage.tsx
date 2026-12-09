import { useParams, Link } from 'react-router-dom';
import { ChevronLeft, Volume2, VolumeX } from 'lucide-react';
import { useState, useCallback, useMemo } from 'react';
import { useLang } from '../context/LangContext';
import { LESSONS } from '../data/lessons';

export default function LessonPage() {
  const { id } = useParams<{ id: string }>();
  const { lang } = useLang();
  const [speaking, setSpeaking] = useState(false);

  const lesson = LESSONS.find((l) => l.id === id);

  const title = lesson ? (lang === 'te' ? lesson.titleTe : lesson.titleEn) : '';
  const desc = lesson ? (lang === 'te' ? lesson.descTe : lesson.descEn) : '';
  const tips = useMemo(
    () => (lesson ? (lang === 'te' ? lesson.tipsTe : lesson.tipsEn) : []),
    [lesson, lang]
  );

  const speak = useCallback(() => {
    if (!('speechSynthesis' in window) || !lesson) return;
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    const utterance = new SpeechSynthesisUtterance(`${title}. ${desc}. ${tips.join('. ')}`);
    utterance.lang = lang === 'te' ? 'te-IN' : 'en-IN';
    utterance.rate = 0.85;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [lesson, speaking, title, desc, tips, lang]);

  if (!lesson) {
    return (
      <div className="page">
        <p>Lesson not found. <Link to="/learn">Back to Learning Center</Link></p>
      </div>
    );
  }

  return (
    <div className="page">
      <div style={{ marginBottom: '1rem' }}>
        <Link to="/learn" className="btn btn-ghost btn-sm" style={{ textDecoration: 'none', marginBottom: '1rem', display: 'inline-flex' }}>
          <ChevronLeft size={18} /> Back
        </Link>
      </div>

      {/* Hero */}
      <div style={{ background: lesson.bg, borderRadius: 'var(--radius-lg)', padding: '2rem', textAlign: 'center', marginBottom: '1.5rem' }}>
        <div style={{ fontSize: '3rem', marginBottom: '0.75rem' }}>{lesson.emoji}</div>
        <h1 style={{ color: lesson.color, fontSize: '1.4rem' }}>{title}</h1>
      </div>

      {/* Listen button */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <button className="btn btn-secondary btn-sm" onClick={speak} id="listen-lesson-btn">
          {speaking ? <><VolumeX size={16} /> Stop</> : <><Volume2 size={16} /> {lang === 'te' ? 'వినండి' : 'Listen'}</>}
        </button>
      </div>

      {/* Description */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <p style={{ fontSize: '1.05rem', lineHeight: 1.8, margin: 0 }}>{desc}</p>
      </div>

      {/* Tips */}
      <div className="card card-elevated">
        <h3 style={{ marginBottom: '1rem' }}>{lang === 'te' ? 'గుర్తుంచుకోండి:' : 'Remember:'}</h3>
        <div className="stack" style={{ gap: '0.75rem' }}>
          {tips.map((tip, i) => (
            <div key={i} style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
              <div style={{ width: 28, height: 28, minWidth: 28, background: lesson.bg, color: lesson.color, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.8rem' }}>
                {i + 1}
              </div>
              <div style={{ fontSize: '0.95rem', lineHeight: 1.6, paddingTop: '0.25rem' }}>{tip}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Navigation */}
      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
        {LESSONS.findIndex((l) => l.id === id) > 0 && (
          <Link to={`/learn/${LESSONS[LESSONS.findIndex((l) => l.id === id) - 1].id}`} className="btn btn-ghost" style={{ flex: 1, textDecoration: 'none' }}>
            ← Previous
          </Link>
        )}
        {LESSONS.findIndex((l) => l.id === id) < LESSONS.length - 1 && (
          <Link to={`/learn/${LESSONS[LESSONS.findIndex((l) => l.id === id) + 1].id}`} className="btn btn-primary" style={{ flex: 1, textDecoration: 'none' }}>
            Next Lesson →
          </Link>
        )}
        {LESSONS.findIndex((l) => l.id === id) === LESSONS.length - 1 && (
          <Link to="/simulate" className="btn btn-primary" style={{ flex: 1, textDecoration: 'none' }}>
            🎮 Try the Practice Simulator
          </Link>
        )}
      </div>
    </div>
  );
}
