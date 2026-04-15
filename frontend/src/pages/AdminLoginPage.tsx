import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Eye, EyeOff, LogIn } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      const { user } = useAuthStore.getState();
      if (!user?.is_admin) {
        useAuthStore.getState().logout();
        setError('This account does not have admin access.');
        return;
      }
      const isAdminDomain = window.location.hostname.startsWith('adminlegalguru');
      navigate(isAdminDomain ? '/' : '/admin');
    } catch {
      setError('Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-4">
      <div className="w-full max-w-md animate-fade-in">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-gradient-to-br from-red-500 to-red-700 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Shield className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-white">Admin Login</h1>
          <p className="text-gray-400 text-sm mt-1">AI Legal Guru Administration</p>
        </div>

        <form onSubmit={handleSubmit} autoComplete="off" className="bg-slate-800 rounded-2xl p-7 border border-slate-700 shadow-sm space-y-5">
          {error && (
            <div className="flex items-center gap-2 text-red-400 text-sm bg-red-900/20 px-4 py-3 rounded-xl border border-red-800 animate-fade-in">
              <div className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
              {error}
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="block text-sm font-medium text-gray-300 mb-1.5">Email</label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="off"
              name="admin_login_email"
              spellCheck={false}
              placeholder="admin@example.com"
              className="w-full border border-slate-600 bg-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-red-500/40 focus:border-red-400 transition-all placeholder:text-gray-500"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-medium text-gray-300 mb-1.5">Password</label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                name="admin_login_password"
                placeholder="Enter admin password"
                className="w-full border border-slate-600 bg-slate-700 text-white rounded-xl px-4 py-3 pe-11 text-sm focus:ring-2 focus:ring-red-500/40 focus:border-red-400 transition-all placeholder:text-gray-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-red-600 to-red-700 text-white py-3.5 rounded-xl font-semibold hover:from-red-700 hover:to-red-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm hover:shadow-md"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <LogIn className="w-4 h-4" /> Sign In as Admin
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
