import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase.js';
import { useLanguage } from '../../context/LanguageContext.jsx';

const AdminLogin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { language, setLanguage, translations } = useLanguage();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;
      if (data.session) {
        const userId = data.session.user.id;
        const { data: adminData, error: adminError } = await supabase
          .from('admins')
          .select('user_id')
          .eq('user_id', userId)
          .maybeSingle();

        if (adminError) throw adminError;

        if (adminData) {
          navigate('/admin/dashboard');
        } else {
          await supabase.auth.signOut();
          setError(translations.admin_unauthorized_error || 'You are not authorized to access the admin panel.');
        }
      }
    } catch (err) {
      setError(err.message || translations.admin_invalid_credentials || 'Invalid login credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden">
        <div className="p-10">
          <div className="text-center mb-10">
            <h1 className="text-3xl font-bold text-slate-900">FreshMart</h1>
            <p className="text-sm text-sky-600 mt-2 uppercase tracking-widest font-bold">
              {translations.admin_portal || 'Admin Portal'}
            </p>
            
            {/* Language switcher */}
            <div className="flex gap-1.5 justify-center items-center mt-4">
              {['en', 'te', 'hi'].map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer flex items-center justify-center ${
                    language === lang
                      ? 'bg-sky-600 text-white shadow'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                  style={{ minHeight: '36px' }}
                >
                  <span>{lang === 'en' ? '🇺🇸 EN' : lang === 'te' ? '🇮🇳 తె' : '🇮🇳 హి'}</span>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="mb-6 rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-600 ring-1 ring-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                {translations.admin_email_label || 'Admin Email'}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 transition"
                placeholder={translations.admin_email_placeholder || 'admin@freshmart.com'}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                {translations.admin_password_label || 'Password'}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 transition"
                placeholder={translations.admin_password_placeholder || '••••••••'}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-slate-900 py-4 text-center font-semibold text-white hover:bg-sky-600 transition disabled:opacity-70 mt-4 flex justify-center items-center gap-2 shadow-lg hover:shadow-xl"
            >
              {loading ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                  {translations.admin_authenticating || 'Authenticating...'}
                </>
              ) : (
                translations.admin_sign_in || 'Sign In'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
