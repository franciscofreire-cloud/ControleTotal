
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomNav } from '../components/BottomNav';
import { supabase } from '../lib/supabase';

interface Sale {
  id: number;
  total_price: string;
  status: string;
  date: string;
  products?: { name: string; img_url?: string };
  people?: { name: string; img_url?: string };
}

interface Product {
  id: number;
  qty: number;
}

interface StoreProfile {
  name: string;
  img_url: string;
}

const DEFAULT_STORE: StoreProfile = {
  name: 'Minha Loja de Beleza',
  img_url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&h=400&fit=crop',
};

const LoadingOverlay: React.FC = () => (
  <div className="fixed inset-0 z-[200] bg-background-light dark:bg-background-dark flex flex-col items-center justify-center animate-in fade-in duration-300">
    <div className="relative">
      <div className="size-20 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="material-symbols-outlined text-primary text-3xl filled animate-pulse">shopping_bag</span>
      </div>
    </div>
    <h2 className="mt-6 text-lg font-black tracking-tight animate-pulse text-slate-800 dark:text-white">Carregando informações...</h2>
    <p className="text-xs text-slate-400 font-bold mt-2">Só um momento</p>
  </div>
);

const DashboardScreen: React.FC = () => {
  const navigate = useNavigate();
  const [sales, setSales] = useState<Sale[]>(() => {
    const cached = localStorage.getItem('dashboard_sales');
    return cached ? JSON.parse(cached) : [];
  });
  const [products, setProducts] = useState<Product[]>(() => {
    const cached = localStorage.getItem('dashboard_products');
    return cached ? JSON.parse(cached) : [];
  });
  const [loading, setLoading] = useState(!sales.length);

  // Profile State
  const [isProfileOpen, setProfileOpen] = useState(false);
  const [profileView, setProfileView] = useState<'menu' | 'edit'>('menu');

  const [store, setStore] = useState<StoreProfile>(() => {
    const cached = localStorage.getItem('dashboard_store');
    return cached ? JSON.parse(cached) : DEFAULT_STORE;
  });

  // Edit Form State
  const [editName, setEditName] = useState('');
  const [editImg, setEditImg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadData = async () => {
    // Only show loading if we have no cached data
    if (sales.length === 0) setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/');
        return;
      }

      // Fetch everything in parallel to speed up loading
      const [productsRes, salesRes, profileRes, peopleRes] = await Promise.all([
        supabase.from('products').select('id, qty').eq('user_id', user.id),
        supabase.from('sales').select('*, products(name, img_url)').eq('user_id', user.id).order('id', { ascending: false }),
        supabase.from('profiles').select('*').eq('user_id', user.id).maybeSingle(),
        supabase.from('people').select('id, name').eq('user_id', user.id)
      ]);

      if (productsRes.data) {
        setProducts(productsRes.data);
        localStorage.setItem('dashboard_products', JSON.stringify(productsRes.data));
      }

      if (salesRes.data) {
        // Map person name from peopleRes if needed
        const mappedSales = salesRes.data.map(s => {
          const person = peopleRes.data?.find(p => p.id === s.person_id || p.id === s.client_id);
          return {
            ...s,
            people: person ? { name: person.name } : undefined
          };
        });
        setSales(mappedSales);
        localStorage.setItem('dashboard_sales', JSON.stringify(mappedSales));
      }

      if (profileRes.data) {
        const newStore = { name: profileRes.data.name, img_url: profileRes.data.img_url };
        setStore(newStore);
        setProfileId(profileRes.data.id);
        localStorage.setItem('dashboard_store', JSON.stringify(newStore));
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const [profileId, setProfileId] = useState<number | null>(null);

  const dashboardData = useMemo(() => {
    // Get today's date in YYYY-MM-DD format relative to local time
    const now = new Date();
    const todayStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');

    let totalHoje = 0;
    let pedidosHoje = 0;

    sales.forEach(s => {
      // s.date is "YYYY-MM-DDT00:00:00.000Z"
      const saleDatePart = s.date.split('T')[0];
      if (saleDatePart === todayStr) {
        totalHoje += parseFloat(s.total_price.replace(',', '.') || '0');
        pedidosHoje++;
      }
    });

    const recentes = sales.slice(0, 4);
    const itensZerados = products.filter(p => p.qty === 0).length;

    return {
      totalHoje,
      pedidosHoje,
      vendasRecentes: recentes,
      itensZerados
    };
  }, [sales, products]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('dashboard_sales');
    localStorage.removeItem('dashboard_products');
    localStorage.removeItem('dashboard_store');
    setProfileOpen(false);
    navigate('/', { replace: true });
  };

  const openEditProfile = () => {
    setEditName(store.name);
    setEditImg(store.img_url);
    setProfileView('edit');
  };

  const handleSaveProfile = async () => {
    if (!editName.trim() || !profileId) return;

    const { error } = await supabase
      .from('profiles')
      .update({ name: editName, img_url: editImg })
      .eq('id', profileId);

    if (error) {
      console.error('Error updating profile:', error);
    } else {
      setStore({ name: editName, img_url: editImg });
      setProfileView('menu');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setEditImg(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark text-slate-900 dark:text-white font-display overflow-y-auto">
      {loading && sales.length === 0 && <LoadingOverlay />}

      {/* Header Estilizado */}
      <header className="px-4 pt-6 pb-4 flex items-center justify-between max-w-md mx-auto relative z-20">
        <div
          onClick={() => { setProfileView('menu'); setProfileOpen(true); }}
          className="flex items-center gap-3 cursor-pointer active:opacity-70 transition-all p-1 -ml-1 rounded-xl hover:bg-white/50 dark:hover:bg-white/5"
        >
          <div className="relative">
            <img
              src={store.img_url}
              className="size-12 rounded-full border-2 border-white shadow-sm object-cover bg-white"
              alt="Logo Loja"
            />
            <span className="absolute bottom-0 right-0 size-3 bg-primary border-2 border-background-light rounded-full"></span>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">Gerenciando,</p>
            <h1 className="text-lg font-black tracking-tight leading-tight">{store.name}</h1>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto pb-32 space-y-8">
        {/* KPI Card Único */}
        <section className="px-4">
          <div className="w-full bg-white dark:bg-surface-dark rounded-[32px] p-6 shadow-card border border-white/50 relative overflow-hidden transition-transform active:scale-95">
            <div className="absolute right-[-5px] top-6 opacity-[0.05] dark:opacity-[0.02]">
              <span className="material-symbols-outlined text-[100px] text-primary">shopping_bag</span>
            </div>

            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-4">
                <span className="material-symbols-outlined text-primary text-[22px] filled">calendar_today</span>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Vendas Hoje</p>
              </div>
              <h3 className="text-4xl font-black mb-4 tracking-tighter">R$ {dashboardData.totalHoje.toFixed(2).replace('.', ',')}</h3>
              <div className="flex items-center gap-3">
                <div className="bg-[#eefcf2] dark:bg-green-900/20 px-3 py-1.5 rounded-full flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px] text-primary font-black">trending_up</span>
                  <span className="text-[11px] font-black text-primary">+12%</span>
                </div>
                <p className="text-[11px] font-bold text-slate-400">{dashboardData.pedidosHoje} {dashboardData.pedidosHoje === 1 ? 'pedido hoje' : 'pedidos hoje'}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Acesso Rápido */}
        <section className="px-4">
          <h2 className="text-lg font-black tracking-tight mb-4 px-1">Acesso Rápido</h2>
          <div className="grid grid-cols-3 gap-4">
            <button
              onClick={() => navigate('/sales/new')}
              className="flex flex-col items-center justify-center aspect-square gap-3 bg-primary rounded-[28px] shadow-lg shadow-primary/20 active:scale-95 transition-all group"
            >
              <div className="size-12 rounded-full bg-white/20 flex items-center justify-center text-white">
                <span className="material-symbols-outlined text-2xl filled">shopping_cart</span>
              </div>
              <span className="text-[11px] font-black text-[#052e11]">Nova Venda</span>
            </button>

            <button
              onClick={() => navigate('/inventory/new')}
              className="flex flex-col items-center justify-center aspect-square gap-3 bg-white dark:bg-surface-dark rounded-[28px] shadow-sm border border-slate-50 dark:border-slate-800 active:scale-95 transition-all"
            >
              <div className="size-12 rounded-full bg-slate-50 dark:bg-white/5 flex items-center justify-center text-slate-900 dark:text-white">
                <span className="material-symbols-outlined text-2xl filled">inventory_2</span>
              </div>
              <span className="text-[11px] font-black text-slate-500 dark:text-slate-400">Novo Produto</span>
            </button>

            <button
              onClick={() => navigate('/clients/new')}
              className="flex flex-col items-center justify-center aspect-square gap-3 bg-white dark:bg-surface-dark rounded-[28px] shadow-sm border border-slate-50 dark:border-slate-800 active:scale-95 transition-all"
            >
              <div className="size-12 rounded-full bg-slate-50 dark:bg-white/5 flex items-center justify-center text-slate-900 dark:text-white">
                <span className="material-symbols-outlined text-2xl filled">person_add</span>
              </div>
              <span className="text-[11px] font-black text-slate-500 dark:text-slate-400">Novo Cliente</span>
            </button>
          </div>
        </section>

        {/* Últimas Vendas */}
        <section className="px-4">
          <div className="flex items-center justify-between mb-4 px-1">
            <h2 className="text-lg font-black tracking-tight">Últimas Vendas</h2>
            <button onClick={() => navigate('/sales')} className="text-xs font-black text-primary uppercase tracking-widest">Ver todas</button>
          </div>

          <div className="space-y-3">
            {dashboardData.vendasRecentes.length > 0 ? (
              dashboardData.vendasRecentes.map((venda) => (
                <div
                  key={venda.id}
                  onClick={() => navigate(`/sales/details/${venda.id}`)}
                  className="bg-white dark:bg-surface-dark p-4 rounded-3xl shadow-sm border border-slate-50 dark:border-slate-800/50 flex items-center justify-between active:scale-[0.98] transition-all cursor-pointer overflow-hidden"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
                    <div className="size-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                      {venda.products?.img_url ? (
                        <img src={venda.products.img_url} className="w-full h-full object-cover" alt="" />
                      ) : (
                        <div className="size-full flex items-center justify-center bg-primary/10 text-primary font-black text-xs">
                          {(venda.people?.name || 'VC').substring(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black text-slate-800 dark:text-white leading-tight line-clamp-1">{venda.products?.name || 'Produto deletado'}</p>
                      <p className="text-[10px] text-slate-400 font-bold mt-1 truncate">Cliente: {venda.people?.name || 'Venda Rápida'}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <div className={`size-2 rounded-full ${venda.status === 'paid' ? 'bg-primary' : 'bg-orange-500'}`}></div>
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                          {venda.status === 'paid' ? 'PAGO' : 'PENDENTE'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 flex flex-col items-end justify-center">
                    <p className="text-base font-black whitespace-nowrap">R$ {venda.total_price}</p>
                    <p className="text-[10px] text-slate-300 font-bold mt-1">{new Date(venda.date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-10 text-center bg-white dark:bg-surface-dark rounded-3xl border border-dashed border-slate-200">
                <p className="text-sm text-slate-400 font-bold">Nenhuma venda recente</p>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Profile Modal */}
      {isProfileOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setProfileOpen(false)}></div>
          <div className="relative w-full max-w-md bg-white dark:bg-surface-dark rounded-t-[40px] p-6 pb-12 flex flex-col animate-in slide-in-from-bottom duration-300 text-slate-900 dark:text-white border-t border-slate-50 dark:border-gray-800 transition-all">
            <div className="w-12 h-1.5 bg-slate-100 dark:bg-gray-700 rounded-full mx-auto mb-6 shrink-0"></div>

            {profileView === 'menu' ? (
              <>
                <div className="flex flex-col items-center mb-8">
                  <div className="size-24 rounded-full p-1 bg-white dark:bg-surface-dark shadow-lg mb-4 relative overflow-hidden">
                    <img src={store.img_url} className="w-full h-full object-cover rounded-full bg-white" />
                  </div>
                  <h3 className="text-2xl font-black">{store.name}</h3>
                  <p className="text-slate-400 font-bold text-sm">
                    Perfil Comercial
                  </p>
                </div>

                <div className="space-y-3">
                  <button
                    onClick={openEditProfile}
                    className="flex items-center gap-4 w-full p-4 rounded-[24px] bg-slate-50 dark:bg-white/5 hover:bg-slate-100 transition-colors"
                  >
                    <span className="material-symbols-outlined text-slate-400">store</span>
                    <span className="font-bold flex-1 text-left">Dados da Loja</span>
                    <span className="material-symbols-outlined text-slate-300">chevron_right</span>
                  </button>

                  <button
                    onClick={() => { setProfileOpen(false); navigate('/earnings'); }}
                    className="flex items-center gap-4 w-full p-4 rounded-[24px] bg-green-50 dark:bg-green-900/10 hover:bg-green-100 transition-colors group"
                  >
                    <span className="material-symbols-outlined text-[#13ec5b] filled">savings</span>
                    <span className="font-black flex-1 text-left text-slate-700 dark:text-slate-200">Meus Ganhos</span>
                    <span className="material-symbols-outlined text-slate-300">chevron_right</span>
                  </button>

                  <button
                    onClick={() => { setProfileOpen(false); navigate('/catalog'); }}
                    className="flex items-center gap-4 w-full p-4 rounded-[24px] bg-blue-50 dark:bg-blue-900/10 hover:bg-blue-100 transition-colors group"
                  >
                    <span className="material-symbols-outlined text-blue-500 filled">menu_book</span>
                    <span className="font-black flex-1 text-left text-slate-700 dark:text-slate-200">Catalogos</span>
                    <span className="material-symbols-outlined text-slate-300">chevron_right</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center gap-4 w-full p-4 rounded-[24px] bg-[#fff2f2] dark:bg-red-900/10 hover:bg-[#ffe5e5] transition-colors group mt-6"
                  >
                    <span className="material-symbols-outlined text-[#d33a3a] filled group-hover:scale-110 transition-transform">logout</span>
                    <span className="font-black flex-1 text-left text-[#d33a3a]">Sair da Conta</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between mb-6">
                  <button onClick={() => setProfileView('menu')} className="size-10 flex items-center justify-center rounded-full bg-slate-50 dark:bg-white/5">
                    <span className="material-symbols-outlined">arrow_back</span>
                  </button>
                  <h3 className="font-black text-lg">Editar Loja</h3>
                  <div className="size-10"></div>
                </div>

                <div className="space-y-6">
                  <div className="flex justify-center">
                    <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                      <div className="size-28 rounded-full overflow-hidden border-4 border-slate-50 dark:border-gray-700 bg-white">
                        <img src={editImg} className="w-full h-full object-cover" />
                      </div>
                      <div className="absolute inset-0 bg-black/30 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="material-symbols-outlined text-white">photo_camera</span>
                      </div>
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/*"
                        className="hidden"
                      />
                      <div className="absolute bottom-0 right-0 bg-primary p-2 rounded-full border-2 border-white text-white">
                        <span className="material-symbols-outlined text-sm block">edit</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-bold ml-1">Nome da Loja</label>
                      <div className="relative group">
                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                          <span className="material-symbols-outlined">store</span>
                        </div>
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full p-4 pl-12 rounded-2xl bg-slate-50 dark:bg-white/5 border-none font-bold"
                          placeholder="Ex: Minha Boutique"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleSaveProfile}
                    className="w-full bg-primary text-[#052e11] font-black h-14 rounded-[24px] shadow-lg shadow-primary/20 mt-4 active:scale-95 transition-all"
                  >
                    Salvar Alterações
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
};

export default DashboardScreen;
