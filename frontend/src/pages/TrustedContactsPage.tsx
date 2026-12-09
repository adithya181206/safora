import { useState, useEffect } from 'react';
import { Users, Plus, Phone, Trash2, UserPlus } from 'lucide-react';
import { useLang } from '../context/LangContext';
import api from '../lib/api';

interface Contact { id: string; name: string; phone: string; relationship: string; }

export default function TrustedContactsPage() {
  const { t } = useLang();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading]   = useState(true);
  const [adding, setAdding]     = useState(false);
  const [form, setForm]         = useState({ name: '', phone: '', relationship: '' });
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState('');
  const [success, setSuccess]   = useState('');

  useEffect(() => {
    api.get<{ contacts: Contact[] }>('/api/trusted-contacts')
      .then(({ data }) => setContacts(data.contacts))
      .catch(() => setError(t('error') as string))
      .finally(() => setLoading(false));
  }, [t]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError(''); setSuccess('');
    try {
      const { data } = await api.post<{ contact: Contact }>('/api/trusted-contacts', form);
      setContacts((c) => [...c, data.contact]);
      setForm({ name: '', phone: '', relationship: '' });
      setAdding(false);
      setSuccess(t('contactAdded') as string);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || (t('error') as string));
    } finally { setSaving(false); }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Remove this trusted contact?')) return;
    try {
      await api.delete(`/api/trusted-contacts/${id}`);
      setContacts((c) => c.filter((x) => x.id !== id));
      setSuccess(t('contactRemoved') as string);
    } catch { setError(t('error') as string); }
  };

  const initials = (name: string) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  if (loading) return <div className="page" style={{ textAlign: 'center', paddingTop: '3rem' }}><div className="spinner" /></div>;

  return (
    <div className="page">
      <div className="page-header">
        <Users size={28} color="var(--color-navy)" />
        <div>
          <h1>{t('trustedContacts')}</h1>
          <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem' }}>{t('trustedContactsDesc')}</p>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
        {t('maxContacts')}
      </div>

      <div className="stack" style={{ marginBottom: '1.5rem' }}>
        {contacts.length === 0 && !adding && (
          <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem', color: 'var(--color-gray-400)' }}>
            <Users size={48} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
            <p>No trusted contacts yet. Add someone you trust.</p>
          </div>
        )}
        {contacts.map((c) => (
          <div key={c.id} className="contact-card">
            <div className="contact-avatar">{initials(c.name)}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700 }}>{c.name}</div>
              <div className="text-muted text-small">{c.relationship}</div>
              <div className="text-small" style={{ color: 'var(--color-navy)' }}>{c.phone}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <a href={`tel:${c.phone}`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }} aria-label={`Call ${c.name}`}>
                <Phone size={16} /> {t('callContact')}
              </a>
              <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-red)' }} onClick={() => remove(c.id)} aria-label={`Remove ${c.name}`}>
                <Trash2 size={16} /> {t('removeContact')}
              </button>
            </div>
          </div>
        ))}
      </div>

      {!adding && contacts.length < 5 && (
        <button className="btn btn-primary btn-full" onClick={() => setAdding(true)} id="add-contact-btn">
          <UserPlus size={18} /> {t('addContact')}
        </button>
      )}

      {adding && (
        <div className="card card-elevated">
          <h3 style={{ marginBottom: '1rem' }}>{t('addContact')}</h3>
          <form onSubmit={save} noValidate>
            <div style={{ marginBottom: '0.875rem' }}>
              <label htmlFor="contact-name">{t('contactName')}</label>
              <input id="contact-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="e.g. Ravi" />
            </div>
            <div style={{ marginBottom: '0.875rem' }}>
              <label htmlFor="contact-phone">{t('contactPhone')}</label>
              <input id="contact-phone" type="tel" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required placeholder="+91 98765 43210" />
            </div>
            <div style={{ marginBottom: '1.25rem' }}>
              <label htmlFor="contact-rel">{t('contactRelationship')}</label>
              <input id="contact-rel" className="input" value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} required placeholder="Son / Daughter / Caregiver" />
            </div>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving || !form.name || !form.phone || !form.relationship}>
                <Plus size={18} /> {saving ? t('loading') : t('save')}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>{t('cancel')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
