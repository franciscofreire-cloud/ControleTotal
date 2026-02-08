
import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabase';

interface Product {
  id: number;
  name: string;
  brand: string;
  qty: number;
  price: string;
  category: string;
  img_url: string;
}

export const CatalogScreen: React.FC = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadProducts = async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('user_id', user.id);
      if (error) {
        console.error('Error loading products:', error);
      } else {
        setProducts(data || []);
      }
      setLoading(false);
    };
    loadProducts();
  }, []);

  const processedProducts = useMemo(() => {
    let result = [...products];

    // Filtro de busca
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(p => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q));
    }

    // Ordenação: Pronta Entrega (estoque > 0) primeiro, depois Indisponível
    return result.sort((a, b) => {
      if (a.qty > 0 && b.qty === 0) return -1;
      if (a.qty === 0 && b.qty > 0) return 1;
      return 0;
    });
  }, [products, searchQuery]);

  const handleShare = () => {
    if (processedProducts.length === 0) return;

    let message = "🛍️ *MEU CATÁLOGO DE PRODUTOS*\n\n";
    message += "_Confira as novidades disponíveis:_\n\n";

    processedProducts.forEach(p => {
      const availability = p.qty > 0 ? "✅ Disponível" : "❌ Indisponível";
      message += `• *${p.name}*\n   💵 R$ ${p.price}\n   ${availability}\n\n`;
    });

    message += "\n📲 _Gostou de algo? Me mande uma mensagem!_";

    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="bg-background-light dark:bg-background-dark min-h-screen font-display text-slate-900 dark:text-white flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white dark:bg-surface-dark border-b border-gray-100 dark:border-gray-800 px-4 h-16 flex items-center justify-between shrink-0">
        <button onClick={() => navigate(-1)} className="p-2 text-slate-400 active:scale-90 transition-transform">
          <span className="material-symbols-outlined text-[28px]">arrow_back</span>
        </button>
        <h1 className="text-lg font-black tracking-tight text-center flex-1">Catalogos</h1>
        <div className="size-10"></div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 space-y-4 pb-32 no-scrollbar">
        {/* Search */}
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400">search</span>
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Buscar no catálogo..."
            className="w-full bg-white dark:bg-surface-dark border-none rounded-2xl py-4 pl-12 pr-4 text-sm font-bold shadow-sm focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {loading ? (
          <div className="py-20 text-center opacity-40 text-sm font-bold">Carregando catálogo...</div>
        ) : (
          /* Lista de Produtos */
          <div className="flex flex-col gap-3">
            {processedProducts.map(p => (
              <div
                key={p.id}
                className={`relative flex bg-white dark:bg-surface-dark rounded-[24px] p-3 shadow-sm border border-gray-50 dark:border-gray-800 active:scale-[0.99] transition-all ${p.qty === 0 ? 'opacity-60 grayscale-[0.5]' : ''}`}
              >
                <div className="flex gap-4 w-full">
                  {/* Imagem */}
                  <div className="size-20 rounded-2xl overflow-hidden bg-gray-50 dark:bg-gray-800 shrink-0 border border-slate-50 dark:border-slate-800">
                    <img src={p.img_url} className="w-full h-full object-cover" alt={p.name} />
                  </div>

                  {/* Conteúdo */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between py-1">
                    <div>
                      <p className="text-[15px] font-black truncate text-[#0f172a] dark:text-white leading-tight">
                        {p.name}
                      </p>
                      <p className="text-slate-400 text-[10px] font-black uppercase mt-1 tracking-wider">
                        {p.category}
                      </p>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-lg font-black text-primary">R$ {p.price}</span>
                      <div className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase ${p.qty > 0
                        ? 'bg-[#f0fdf4] text-primary-dark dark:bg-green-900/20 dark:text-green-400'
                        : 'bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500'
                        }`}>
                        {p.qty > 0 ? 'Pronta Entrega' : 'Indisponível'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && processedProducts.length === 0 && (
          <div className="py-20 text-center opacity-40">
            <span className="material-symbols-outlined text-5xl mb-2">menu_book</span>
            <p className="text-sm font-bold">Nenhum produto encontrado.</p>
          </div>
        )}
      </main>

      {/* Floating Share Button */}
      <div className="fixed bottom-6 left-0 right-0 px-6 z-50">
        <div className="max-w-md mx-auto">
          <button
            onClick={handleShare}
            className="w-full bg-[#13ec5b] text-[#052e11] font-black h-16 rounded-[24px] shadow-xl flex items-center justify-center gap-3 active:scale-95 transition-all group"
          >
            <span className="material-symbols-outlined filled">share</span>
            Compartilhar WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
};
