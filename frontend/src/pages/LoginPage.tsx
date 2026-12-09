import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';

export default function LoginPage() {
  const { login } = useAuth();
  const { t, lang, setLang } = useLang();
  const navigate = useNavigate();

  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err: unknown) {
      const fbErr = err as { code?: string; message?: string; response?: { data?: { error?: string } } };
      const apiMsg = fbErr?.response?.data?.error;
      if (apiMsg) {
        setError(apiMsg);
      } else if (fbErr?.code === 'auth/invalid-credential' || fbErr?.code === 'auth/wrong-password' || fbErr?.code === 'auth/user-not-found') {
        setError('Invalid email or password.');
      } else if (fbErr?.code === 'auth/too-many-requests') {
        setError('Too many failed attempts. Please try again later.');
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
          <button
            onClick={() => setLang(lang === 'en' ? 'te' : 'en')}
            className="btn btn-ghost btn-sm"
            style={{ minHeight: 36, padding: '0 0.75rem', fontSize: '0.85rem' }}
          >
            {lang === 'en' ? 'తెలుగు' : 'English'}
          </button>
        </div>

        <h2 style={{ marginBottom: '0.25rem' }}>{t('loginTitle')}</h2>
        <p className="text-muted" style={{ marginBottom: '1.5rem' }}>{t('loginSubtitle')}</p>

        {error && <div className="alert alert-danger" role="alert" style={{ marginBottom: '1rem' }}>{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="login-email">{t('email')}</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="your@email.com"
            />
          </div>

          <div style={{ marginBottom: '1.5rem', position: 'relative' }}>
            <label htmlFor="login-password">{t('password')}</label>
            <input
              id="login-password"
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{ paddingRight: '3rem' }}
            />
            <button
              type="button"
              onClick={() => setShowPw((s) => !s)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              style={{ position: 'absolute', right: '0.75rem', bottom: '0.875rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-gray-400)' }}
            >
              {showPw ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={loading || !email || !password}
            id="login-submit-btn"
          >
            {loading ? t('loggingIn') : t('signIn')}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.95rem' }}>
          {t('noAccount')}{' '}
          <Link to="/register">{t('signUp')}</Link>
        </p>
      </div>
    </div>
  );
}
