import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function AuthPage() {
  const { login, register, authLoading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (mode === 'register' && displayName.trim().length < 2) {
      setFormError('Please enter a display name (at least 2 characters).');
      return;
    }
    if (!email.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }

    try {
      if (mode === 'register') {
        await register(displayName.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      navigate('/garden');
    } catch (err) {
      setFormError(err?.response?.data?.message || 'Could not sign in. Please check your details.');
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <div className="rounded-[2rem] border border-[#49634D]/12 bg-white p-8 shadow-sm">
        <p className="text-sm text-[#49634D]">BloomTime Account</p>
        <h1 className="font-display mt-1 text-3xl font-semibold text-[#263328]">
          {mode === 'register' ? 'Create your garden' : 'Welcome back'}
        </h1>
        <p className="mt-2 text-sm text-[#58695B]">
          {mode === 'register'
            ? 'Save your bloomed flowers and track focus progress in PostgreSQL.'
            : 'Sign in to revisit your garden and continue growing.'}
        </p>

        <div className="mt-6 flex rounded-full bg-[#FFF9F0] p-1 border border-[#49634D]/10">
          <button
            type="button"
            onClick={() => { setMode('login'); setFormError(''); }}
            className={`flex-1 rounded-full py-2 text-sm font-medium transition-colors ${
              mode === 'login' ? 'bg-[#49634D] text-[#FFF9F0]' : 'text-[#58695B]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setFormError(''); }}
            className={`flex-1 rounded-full py-2 text-sm font-medium transition-colors ${
              mode === 'register' ? 'bg-[#49634D] text-[#FFF9F0]' : 'text-[#58695B]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="displayName" className="block text-sm font-medium text-[#263328]">
                Display Name
              </label>
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-[#49634D]/20 bg-[#FFF9F0]/60 px-4 py-2.5 text-sm outline-none focus:border-[#49634D]"
                placeholder="Salma Benali"
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[#263328]">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 w-full rounded-xl border border-[#49634D]/20 bg-[#FFF9F0]/60 px-4 py-2.5 text-sm outline-none focus:border-[#49634D]"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-[#263328]">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              className="mt-1 w-full rounded-xl border border-[#49634D]/20 bg-[#FFF9F0]/60 px-4 py-2.5 text-sm outline-none focus:border-[#49634D]"
              placeholder="At least 8 characters"
            />
          </div>

          {formError && (
            <p className="rounded-xl bg-[#F4C6D7]/45 px-4 py-2.5 text-sm text-[#4A2535]" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full rounded-full bg-[#49634D] py-3 text-sm font-medium text-[#FFF9F0] transition-colors hover:bg-[#3B513E] disabled:opacity-50"
          >
            {authLoading ? 'Please wait...' : mode === 'register' ? 'Create Account' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
