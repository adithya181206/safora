import { useEffect, useState } from 'react';

interface SlowDownProps {
  onDone: () => void;
}

export default function SlowDownInterstitial({ onDone }: SlowDownProps) {
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    if (countdown <= 0) { onDone(); return; }
    const t = setTimeout(() => setCountdown((c) => c - 1), 700);
    return () => clearTimeout(t);
  }, [countdown, onDone]);

  return (
    <div className="slowdown-overlay" role="status" aria-live="polite">
      <div className="slowdown-icon">🛡️</div>
      <div className="slowdown-title">Take a breath</div>
      <div className="slowdown-sub">Here's what we found…</div>
      <div style={{ marginTop: '1.5rem', fontSize: '2rem', fontWeight: 800, opacity: 0.6 }}>
        {countdown > 0 ? countdown : ''}
      </div>
    </div>
  );
}
