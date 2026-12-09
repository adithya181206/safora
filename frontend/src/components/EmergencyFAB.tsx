import { useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { useLang } from '../context/LangContext';

export default function EmergencyFAB() {
  const navigate = useNavigate();
  const { t } = useLang();
  return (
    <button
      className="emergency-fab"
      onClick={() => navigate('/emergency')}
      aria-label="Emergency: I think I am being scammed"
      id="emergency-fab-btn"
    >
      <AlertTriangle size={18} style={{ flexShrink: 0 }} />
      <span>{t('emergencyButton')}</span>
    </button>
  );
}
