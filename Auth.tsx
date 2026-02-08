
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from './lib/supabase';

const LoginScreen: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Sign out first to ensure a clean state
    await supabase.auth.signOut();

    console.log('Attempting login with:', email);
    const { data, error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    console.log('Login result:', { data, error: loginError });

    if (loginError) {
      console.error('Login error:', loginError);
      setError(loginError.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos' : loginError.message);
    } else if (data.user) {
      console.log('Login successful for:', data.user.email);
      navigate('/dashboard');
    } else {
      setError('Ocorreu um erro inesperado ao fazer login.');
    }
    setLoading(false);
  };

  const handleForgotPassword = () => {
    let targetEmail = email;

    if (!targetEmail) {
      const input = window.prompt("Digite seu e-mail para recuperar a senha:");
      if (!input) return;
      targetEmail = input;
    }

    // Simulação de envio de e-mail
    window.alert(`Uma nova senha temporária foi enviada para: ${targetEmail}\n\nVerifique sua caixa de entrada e spam.`);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#f8fafc] dark:bg-background-dark transition-colors duration-500 overflow-hidden relative">

      {/* Dynamic Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] size-[400px] bg-primary/10 dark:bg-primary/5 rounded-full blur-[100px] animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] size-[400px] bg-blue-500/10 dark:bg-blue-900/5 rounded-full blur-[100px] animate-pulse delay-700"></div>

      <div className="w-full max-w-[420px] z-10 flex flex-col animate-in fade-in zoom-in duration-700">

        {/* Brand/Logo Area */}
        <div className="flex flex-col items-center mb-10 text-center">
          <div className="size-20 bg-white dark:bg-surface-dark rounded-[24px] shadow-2xl shadow-primary/20 flex items-center justify-center mb-6 border border-white dark:border-white/5 relative group overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-tr from-primary/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <span className="material-symbols-outlined text-4xl text-primary filled scale-110 group-hover:rotate-12 transition-transform duration-500">
              shopping_bag
            </span>
          </div>
          <h1 className="text-slate-900 dark:text-white text-3xl font-black tracking-tight mb-2">
            Bem-vindo de volta!
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium leading-relaxed px-4">
            Gerencie seu negócio com a melhor ferramenta de vendas.
          </p>
        </div>

        {/* Login Form Container */}
        <div className="bg-white/70 dark:bg-surface-dark/40 backdrop-blur-xl border border-white/50 dark:border-white/5 rounded-[40px] p-8 shadow-2xl shadow-slate-200/50 dark:shadow-none">
          <form className="flex flex-col gap-5" onSubmit={handleLogin}>

            {error && (
              <div className="bg-red-50 dark:bg-red-900/10 text-red-500 p-4 rounded-2xl text-[11px] font-black border border-red-100 dark:border-red-900/20 animate-shake">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-sm">error</span>
                  {error}
                </div>
              </div>
            )}

            {/* Email Input */}
            <div className="space-y-2">
              <label className="text-slate-500 dark:text-gray-400 text-xs font-black uppercase tracking-widest ml-1">
                E-mail
              </label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors">
                  <span className="material-symbols-outlined text-[20px]">mail</span>
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-14 bg-slate-50/50 dark:bg-white/5 border-none rounded-2xl pl-12 pr-4 text-base font-bold text-slate-900 dark:text-white placeholder:text-slate-300 focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                  placeholder="Seu e-mail"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-2">
              <div className="flex justify-between items-center px-1">
                <label className="text-slate-500 dark:text-gray-400 text-xs font-black uppercase tracking-widest">
                  Senha
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-[10px] font-black text-primary uppercase tracking-widest hover:opacity-70"
                >
                  Esqueceu a senha?
                </button>
              </div>

              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors">
                  <span className="material-symbols-outlined text-[20px]">lock_open</span>
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-14 bg-slate-50/50 dark:bg-white/5 border-none rounded-2xl pl-12 pr-12 text-base font-bold text-slate-900 dark:text-white placeholder:text-slate-300 focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                  placeholder="Sua senha"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-primary transition-colors p-1"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="mt-6 w-full h-14 bg-primary hover:brightness-105 text-[#052e11] rounded-[24px] font-black text-lg shadow-xl shadow-primary/20 hover:shadow-primary/30 active:scale-[0.98] transition-all duration-300 flex items-center justify-center gap-3 disabled:opacity-50"
            >
              <span className="font-black whitespace-nowrap">{loading ? 'Verificando...' : 'Acessar Conta'}</span>
              {!loading && (
                <div className="size-8 rounded-full bg-white/20 flex items-center justify-center -mr-2">
                  <span className="material-symbols-outlined text-lg">arrow_forward</span>
                </div>
              )}
            </button>
          </form>
        </div>

        {/* Bottom decorative text removed sign-up */}
        <div className="mt-8 text-center opacity-40">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
            Acesso Restrito ao Gestor
          </p>
        </div>
      </div>

      {/* Footer Version */}
      <div className="absolute bottom-8 left-0 right-0 text-center px-6">
        <p className="text-[10px] text-slate-300 dark:text-slate-600 font-black tracking-widest uppercase">
          Versão 1.1.0 • Sistema Seguro
        </p>
      </div>

    </div>
  );
};

export default LoginScreen;
