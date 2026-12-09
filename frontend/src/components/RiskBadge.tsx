import { ShieldCheck, TriangleAlert, ShieldAlert } from 'lucide-react';

type RiskLevel = 'LOW' | 'CAUTION' | 'HIGH';

interface RiskBadgeProps {
  level: RiskLevel;
  score?: number;
  size?: 'sm' | 'md' | 'lg';
}

const config = {
  LOW:     { cls: 'badge-low',     icon: ShieldCheck,  label: '🟢 Low Concern' },
  CAUTION: { cls: 'badge-caution', icon: TriangleAlert, label: '🟠 Caution' },
  HIGH:    { cls: 'badge-high',    icon: ShieldAlert,  label: '🔴 High-Risk Indicators' },
};

export default function RiskBadge({ level, score, size = 'md' }: RiskBadgeProps) {
  const { cls, label } = config[level];
  const fontSize = size === 'lg' ? '1rem' : size === 'sm' ? '0.75rem' : '0.85rem';
  return (
    <span className={`badge ${cls}`} style={{ fontSize }} role="status" aria-label={label}>
      {label}
      {score !== undefined && (
        <span style={{ opacity: 0.75, fontWeight: 600, marginLeft: '0.25rem' }}>
          ({score}/100)
        </span>
      )}
    </span>
  );
}
