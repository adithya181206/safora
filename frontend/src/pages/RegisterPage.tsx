import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const { t, lang, setLang } = useLang();
  const navigate = useNavigate();

  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setLoading(true);
    try {
      await register(name, email, password, lang);
      navigate('/');
    } catch (err: unknown) {
      const fbErr = err as { code?: string; message?: string; response?: { data?: { error?: string } } };
      const apiMsg = fbErr?.response?.data?.error;
      if (apiMsg) {
        setError(apiMsg);
      } else if (fbErr?.code === 'auth/email-already-in-use') {
        setError('An account with this email already exists.');
      } else if (fbErr?.code === 'auth/weak-password') {
        setError('Password must be at least 8 characters.');
      } else if (fbErr?.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else {
        setError(fbErr?.message || (t('error') as string));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <Shield size={48} color="var(--color-navy)" style={{ margin: '0 auto 0.5rem' }} />
          <h1>{t('appName')}</h1>
          <p>{t('tagline')}</p>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
          <button onClick={() => setLang(lang === 'en' ? 'te' : 'en')} className="btn btn-ghost btn-sm" style={{ minHeight: 36, padding: '0 0.75rem', fontSize: '0.85rem' }}>
            {lang === 'en' ? 'తెలుగు' : 'English'}
          </button>
        </div>

        <h2 style={{ marginBottom: '0.25rem' }}>{t('registerTitle')}</h2>
        <p className="text-muted" style={{ marginBottom: '1.5rem' }}>{t('registerSubtitle')}</p>

        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="reg-name">{t('name')}</label>
            <input id="reg-name" type="text" autoComplete="name" className="input" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Your full name" />
          </div>
          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="reg-email">{t('email')}</label>
            <input id="reg-email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="your@email.com" />
          </div>
          <div style={{ marginBottom: '1.5rem', position: 'relative' }}>
            <label htmlFor="reg-password">{t('password')}</label>
            <input id="reg-password" type={showPw ? 'text' : 'password'} autoComplete="new-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="At least 8 characters" style={{ paddingRight: '3rem' }} />
            <button type="button" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'} style={{ position: 'absolute', right: '0.75rem', bottom: '0.875rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-gray-400)' }}>
              {showPw ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label>Language / భాష</label>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {(['en', 'te'] as const).map((l) => (
                <button key={l} type="button" onClick={() => setLang(l)}
                  className={`btn btn-sm ${lang === l ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ flex: 1 }}>
                  {l === 'en' ? 'English' : 'తెలుగు'}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={loading || !name || !email || !password} id="register-submit-btn">
            {loading ? t('registering') : t('createAccount')}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.95rem' }}>
          {t('haveAccount')}{' '}<Link to="/login">{t('signInLink')}</Link>
        </p>
      </div>
    </div>
  );
}
