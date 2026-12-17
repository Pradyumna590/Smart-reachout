import React, { useState } from 'react';
import Modal from './Modal.jsx';
import { apiFetch, setToken } from '../api.js';
import { Sprout } from 'lucide-react';

export default function AuthModal({ open, onClose, onAuthSuccess, demoMode = false }) {
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'farmer',
    village: '',
    crops: '',
    specialty: '',
  });

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email: form.email, password: form.password }
          : form;
      const data = await apiFetch(endpoint, { method: 'POST', body: payload });
      setToken(data.token);
      onAuthSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (email, password) => {
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/api/auth/login', { method: 'POST', body: { email, password } });
      setToken(data.token);
      onAuthSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'login' ? 'Sign in to Smart Reach-Out' : 'Join the Farming Community'}
      subtitle="Save resources, join discussions, share equipment, and connect with verified agri-experts."
      maxWidth="max-w-md"
    >
      {/* Mode Switch */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-cream rounded-xl mb-5 border border-line">
        <button
          type="button"
          onClick={() => { setMode('login'); setError(''); }}
          className={`py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
            mode === 'login' ? 'bg-white text-forest shadow-xs' : 'text-muted hover:text-ink'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => { setMode('register'); setError(''); }}
          className={`py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
            mode === 'register' ? 'bg-white text-forest shadow-xs' : 'text-muted hover:text-ink'
          }`}
        >
          Create Account
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-orange-50 border border-orange-200 text-sm text-alert font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === 'register' && (
          <>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Full Name *</label>
              <input className="input-field" required placeholder="e.g. Ramesh Naidu" value={form.name} onChange={update('name')} />
            </div>
            <p className="text-xs text-muted bg-parchment border border-line rounded-xl px-3 py-2">
              New accounts start as <strong className="text-ink">Farmer</strong>. Expert and Coordinator roles are assigned after verification.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Village / District</label>
                <input className="input-field" placeholder="e.g. Guntur, AP" value={form.village} onChange={update('village')} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Primary Crops</label>
                <input className="input-field" placeholder="e.g. Paddy, Cotton" value={form.crops} onChange={update('crops')} />
              </div>
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Email *</label>
          <input className="input-field" type="email" required placeholder="you@example.com" value={form.email} onChange={update('email')} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Password *</label>
          <input className="input-field" type="password" required minLength={6} placeholder="Minimum 6 characters" value={form.password} onChange={update('password')} />
        </div>

        <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 mt-2">
          {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
        </button>
      </form>

      {/* Quick Demo Login — shown only when DEMO_MODE is enabled on the server; farmer only */}
      {demoMode && (
        <div className="mt-5 pt-4 border-t border-line">
          <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-2.5 text-center">
            Demo Mode
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={() => quickLogin('ravi@smartreachout.org', 'farmer123')}
            className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl border border-line hover:border-forest-light hover:bg-sage/40 transition text-sm font-semibold text-ink cursor-pointer"
          >
            <Sprout className="w-4 h-4 text-forest" />
            Continue as Demo Farmer (Ravi Kumar)
          </button>
        </div>
      )}
    </Modal>
  );
}
