import { useState, useEffect, useCallback } from 'react';
import { Volume2, VolumeX, MessageCircle } from 'lucide-react';
import { useLang } from '../context/LangContext';

interface ScanIndicatorSummary {
  type: string;
  evidence: string;
}

interface ScanResultActionsProps {
  riskLevel: 'LOW' | 'CAUTION' | 'HIGH';
  riskScore: number;
  category: string;
  explanation: string;
  indicators: ScanIndicatorSummary[];
}

export default function ScanResultActions({
  riskLevel,
  riskScore,
  category,
  explanation,
  indicators,
}: ScanResultActionsProps) {
  const { lang } = useLang();
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleReadAloud = useCallback(() => {
    if (!('speechSynthesis' in window)) {
      alert('Text-to-speech is not supported in this browser.');
      return;
    }

    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const levelLabel =
      riskLevel === 'HIGH' ? 'High Risk' : riskLevel === 'CAUTION' ? 'Caution' : 'Low Concern';
    const cleanExplanation = explanation.replace(/[✓❌🚨🟢🟠🔴•]/gu, ' ').replace(/\s+/g, ' ').trim();
    const textToSpeak = `${levelLabel}. Score ${riskScore} out of 100. Category: ${category}. ${cleanExplanation}`;

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = lang === 'te' ? 'te-IN' : 'en-IN';
    utterance.rate = 0.9;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [speaking, riskLevel, riskScore, category, explanation, lang]);

  // Build redacted WhatsApp summary for CAUTION / HIGH results (never includes raw user text/URL)
  const buildWhatsAppUrl = () => {
    const redFlags =
      indicators.length > 0
        ? indicators
            .slice(0, 4)
            .map((ind) => `• ${ind.type.replace(/_/g, ' ')}: ${ind.evidence}`)
            .join('\n')
        : '• Multiple suspicious fraud signals detected';

    const message = [
      '🛡️ Safora (ScamSathi AI) Safety Check',
      `Risk Level: ${riskLevel} (${riskScore}/100)`,
      `Category: ${category.replace(/_/g, ' ')}`,
      '',
      'Key Red Flags:',
      redFlags,
      '',
      'Safora flagged this as risky—can you double-check this for me?',
    ].join('\n');

    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.625rem', marginTop: '1rem' }}>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={toggleReadAloud}
        id="read-result-aloud-btn"
      >
        {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
        {speaking
          ? lang === 'te'
            ? 'ఆపండి'
            : 'Stop Reading'
          : lang === 'te'
          ? 'ఫలితాన్ని వినండి'
          : 'Read Result Aloud'}
      </button>

      {(riskLevel === 'CAUTION' || riskLevel === 'HIGH') && (
        <a
          href={buildWhatsAppUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-sm"
          id="ask-family-whatsapp-btn"
          style={{
            backgroundColor: '#16a34a',
            color: '#ffffff',
            textDecoration: 'none',
          }}
        >
          <MessageCircle size={16} />
          {lang === 'te' ? 'కుటుంబాన్ని అడగండి (WhatsApp)' : 'Ask Family on WhatsApp'}
        </a>
      )}
    </div>
  );
}
