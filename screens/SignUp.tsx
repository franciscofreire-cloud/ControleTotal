
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export const SignUpScreen: React.FC = () => {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSignUp = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (password !== confirmPassword) {
            setError('As senhas não coincidem');
            return;
        }

        setLoading(true);
        const { data, error: signUpError } = await supabase.auth.signUp({
            email,
            password,
        });

        if (signUpError) {
            setError(signUpError.message);
        } else if (data.user) {
            // Initialize profile for the new user
            const namePart = email.split('@')[0];
            const formattedName = namePart.charAt(0).toUpperCase() + namePart.slice(1).toLowerCase();

            const { error: profileError } = await supabase
                .from('profiles')
                .insert({
                    name: formattedName,
                    img_url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&h=400&fit=crop',
                    user_id: data.user.id
                });

            if (profileError) {
                console.error('Error creating profile:', profileError);
            }

            window.alert('Conta criada com sucesso! Verifique seu e-mail para confirmar o cadastro.');
            navigate('/');
        }
        setLoading(false);
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-white dark:bg-background-dark transition-colors duration-300">

            <div className="absolute top-0 left-0 right-0 h-64 bg-gradient-to-b from-[#f0fdf4] to-transparent dark:from-green-900/10 pointer-events-none"></div>

            <div className="w-full max-w-[400px] z-10 flex flex-col">

                <div className="text-center mb-10 space-y-3">
                    <h1 className="text-slate-900 dark:text-white text-3xl font-black tracking-tight">
                        Criar Conta
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm font-medium leading-relaxed max-w-xs mx-auto">
                        Junte-se a nós e comece a gerenciar seu negócio hoje mesmo.
                    </p>
                </div>

                <form className="flex flex-col gap-5" onSubmit={handleSignUp}>

                    {error && (
                        <div className="bg-red-50 text-red-500 p-4 rounded-2xl text-xs font-bold border border-red-100 animate-in fade-in slide-in-from-top-1">
                            {error}
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="text-slate-900 dark:text-gray-200 text-sm font-bold ml-1">
                            E-mail
                        </label>
                        <div className="relative group">
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full h-14 bg-white dark:bg-surface-dark border border-slate-200 dark:border-gray-700 rounded-2xl px-4 pr-12 text-base font-medium text-slate-900 dark:text-white placeholder:text-slate-300 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all shadow-sm"
                                placeholder="ex: maria@exemplo.com"
                            />
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400">
                                mail
                            </span>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-slate-900 dark:text-gray-200 text-sm font-bold ml-1">
                            Senha
                        </label>
                        <div className="relative group">
                            <input
                                type={showPassword ? "text" : "password"}
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full h-14 bg-white dark:bg-surface-dark border border-slate-200 dark:border-gray-700 rounded-2xl px-4 pr-12 text-base font-medium text-slate-900 dark:text-white placeholder:text-slate-300 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all shadow-sm"
                                placeholder="Mínimo 6 caracteres"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1"
                            >
                                <span className="material-symbols-outlined text-[20px]">
                                    {showPassword ? 'visibility' : 'visibility_off'}
                                </span>
                            </button>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-slate-900 dark:text-gray-200 text-sm font-bold ml-1">
                            Confirmar Senha
                        </label>
                        <div className="relative group">
                            <input
                                type={showPassword ? "text" : "password"}
                                required
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className="w-full h-14 bg-white dark:bg-surface-dark border border-slate-200 dark:border-gray-700 rounded-2xl px-4 pr-12 text-base font-medium text-slate-900 dark:text-white placeholder:text-slate-300 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all shadow-sm"
                                placeholder="Repita sua senha"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="mt-4 w-full h-14 bg-primary hover:bg-[#0fb846] text-[#052e11] rounded-2xl font-black text-lg shadow-lg shadow-primary/20 active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 group disabled:opacity-50"
                    >
                        <span>{loading ? 'Criando...' : 'Criar Conta'}</span>
                        {!loading && <span className="material-symbols-outlined text-xl group-hover:translate-x-1 transition-transform">arrow_forward</span>}
                    </button>

                </form>

                <div className="mt-8 text-center">
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                        Já tem uma conta? <Link to="/" className="text-primary font-bold hover:underline">Entrar agora</Link>
                    </p>
                </div>
            </div>

            <div className="absolute bottom-6 left-0 right-0 text-center px-6">
                <p className="text-xs text-slate-300 dark:text-slate-600 font-medium tracking-tight">
                    AO SE CADASTRAR VOCÊ CONCORDA COM OS <span className="underline">TERMOS DE USO</span>
                </p>
            </div>

        </div>
    );
};

export default SignUpScreen;
