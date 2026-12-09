import { useState } from 'react';
import { Settings, Globe, Type, Clock, Shield } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import type { Language } from '../i18n';

const FONT_SIZES = [
  { label: 'Small', key: 'fontSizeSmall', scale: 0.9 },
  { label: 'Medium', key: 'fontSizeMedium', scale: 1.0 },
  { label: 'Large', key: 'fontSizeLarge', scale: 1.2 },
  { label: 'Extra Large', key: 'fontSizeExtraLarge', scale: 1.45 },
];

const RETENTION_OPTIONS = [
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
  { label: '180 days', value: 180 },
  { label: 'Never (I will delete manually)', value: 365 },
];

export default function SettingsPage() {
  const { t, lang, setLang } = useLang();
  const { user, updateUser } = useAuth();

  const [fontSize, setFontSize]     = useState(user?.fontSizeScale ?? 1.0);
  const [retention, setRetention]   = useState(user?.retentionDays ?? 90);
  const [saving, setSaving]         = useState(false);
  const [saved, setSaved]           = useState(false);
  const [error, setError]           = useState('');

  const applyFontSize = (scale: number) => {
    setFontSize(scale);
    document.documentElement.style.setProperty('--font-size-scale', String(scale));
  };

  const save = async () => {
    setSaving(true); setSaved(false); setError('');
    try {
      const { data } = await api.patch('/api/auth/settings', {
        preferredLanguage: lang,
        fontSizeScale: fontSize,
        retentionDays: retention,
      });
      updateUser(data.user);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError(t('error') as string);
    } finally { setSaving(false); }
  };

  return (
    <div className="page">
      <div className="page-header">
        <Settings size={28} color="var(--color-navy)" />
        <h1>{t('settingsTitle')}</h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {saved && <div className="alert alert-success">{t('settingsSaved')}</div>}

      {/* Language */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="row" style={{ marginBottom: '1rem' }}>
          <Globe size={22} color="var(--color-navy)" />
          <h3 style={{ margin: 0 }}>{t('language')}</h3>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {(['en', 'te'] as Language[]).map((l) => (
            <button key={l} className={`btn ${lang === l ? 'btn-primary' : 'btn-ghost'}`} style={{ flex: 1 }}
              onClick={() => setLang(l)} id={`lang-${l}-btn`}>
              {l === 'en' ? '🇬🇧 English' : '🇮🇳 తెలుగు'}
            </button>
          ))}
        </div>
      </div>

      {/* Font size */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="row" style={{ marginBottom: '1rem' }}>
          <Type size={22} color="var(--color-navy)" />
          <h3 style={{ margin: 0 }}>{t('fontSize')}</h3>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.625rem' }}>
          {FONT_SIZES.map((fs) => (
            <button key={fs.scale}
              className={`btn ${Math.abs(fontSize - fs.scale) < 0.01 ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => applyFontSize(fs.scale)}
              id={`font-size-${fs.key}-btn`}
              style={{ fontSize: `${fs.scale * 14}px` }}>
              {t(fs.key as Parameters<typeof t>[0]) as string}
            </button>
          ))}
        </div>
        <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--color-gray-50)', borderRadius: 'var(--radius-md)' }}>
          <p style={{ margin: 0 }}>This is a preview of the current text size. Make sure it feels comfortable to read.</p>
        </div>
      </div>

      {/* Retention */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="row" style={{ marginBottom: '1rem' }}>
          <Clock size={22} color="var(--color-navy)" />
          <h3 style={{ margin: 0 }}>{t('historyRetention')}</h3>
        </div>
        <div className="stack" style={{ gap: '0.5rem' }}>
          {RETENTION_OPTIONS.map((opt) => (
            <label key={opt.value} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '0.625rem', borderRadius: 'var(--radius-sm)', background: retention === opt.value ? 'var(--color-sky-light)' : 'transparent' }}>
              <input type="radio" name="retention" value={opt.value} checked={retention === opt.value}
                onChange={() => setRetention(opt.value)} style={{ width: 20, height: 20 }} />
              <span style={{ fontWeight: retention === opt.value ? 700 : 400 }}>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Privacy note */}
      <div className="alert alert-info" style={{ marginBottom: '1.5rem' }}>
        <Shield size={20} style={{ flexShrink: 0 }} />
        <span style={{ fontSize: '0.9rem' }}>{t('privacyNote')}</span>
      </div>

      <button className="btn btn-primary btn-full btn-lg" onClick={save} disabled={saving} id="save-settings-btn">
        {saving ? t('loading') : t('saveSettings')}
      </button>
    </div>
  );
}
