
import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BottomNav } from '../components/BottomNav';
import { supabase } from '../lib/supabase';
import { compressImage } from '../lib/imageCompression';

// Interface
interface Product {
  id: number;
  name: string;
  brand: string;
  qty: number;
  cost_price: string;
  price: string;
  category: string;
  img_url: string;
}

export const StockListScreen: React.FC = () => {
  const navigate = useNavigate();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState(true);

  // Estado para controlar a confirmação visual de exclusão
  const [isDeleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);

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
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading products:', error);
    } else {
      setProducts(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  // Resetar confirmação ao fechar ou trocar produto
  useEffect(() => {
    if (!selectedProduct) setDeleteConfirmOpen(false);
  }, [selectedProduct]);

  const uniqueCategories = useMemo(() => {
    const cats = new Set(products.map(p => p.category));
    return ['Todos', ...Array.from(cats)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    let result = products;
    if (activeCategory !== 'Todos') {
      result = result.filter(p => p.category === activeCategory);
    }
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase();
      result = result.filter(p =>
        p.name.toLowerCase().includes(query)
      );
    }
    return result;
  }, [products, activeCategory, searchQuery]);

  const handleStockAdjustment = async (amount: number) => {
    if (!selectedProduct) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const newQty = Math.max(0, selectedProduct.qty + amount);

    const { error } = await supabase
      .from('products')
      .update({ qty: newQty })
      .eq('id', selectedProduct.id)
      .eq('user_id', user.id);

    if (error) {
      alert("Erro ao ajustar estoque");
    } else {
      setSelectedProduct({ ...selectedProduct, qty: newQty });
      loadProducts();
    }
  };

  // Função que executa a exclusão de fato
  const executeDelete = async () => {
    if (!selectedProduct) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', selectedProduct.id)
      .eq('user_id', user.id);

    if (error) {
      alert("Erro ao excluir produto");
    } else {
      setSelectedProduct(null);
      setDeleteConfirmOpen(false);
      loadProducts();
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8f6] dark:bg-background-dark text-text-main dark:text-white pb-32 font-display">
      <header className="sticky top-0 z-20 bg-white dark:bg-surface-dark border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center px-4 py-3 justify-between gap-3">
          <button className="flex size-10 items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-800">
            <span className="material-symbols-outlined">menu</span>
          </button>
          <div className="flex-1 relative">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <span className="material-symbols-outlined text-gray-400 text-[20px]">search</span>
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#f0f4f2] dark:bg-[#25422e] border-none text-sm focus:ring-2 focus:ring-primary/50"
              placeholder="Buscar no estoque..."
            />
          </div>
        </div>
      </header>

      <div className="flex gap-3 px-4 py-3 overflow-x-auto no-scrollbar">
        {uniqueCategories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`flex h-9 shrink-0 items-center justify-center gap-x-2 rounded-full px-5 transition-all ${activeCategory === cat
              ? 'bg-primary text-[#052e11] font-black'
              : 'bg-white dark:bg-surface-dark border border-gray-200 dark:border-gray-700 text-sm font-bold text-slate-400'
              }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 px-4">
        {loading ? (
          <div className="py-20 text-center opacity-40">
            <p className="text-sm font-bold">Carregando estoque...</p>
          </div>
        ) : (
          filteredProducts.map((p) => (
            <div
              key={p.id}
              onClick={() => setSelectedProduct(p)}
              className="relative flex bg-white dark:bg-surface-dark rounded-[24px] p-3 shadow-sm border border-gray-50 dark:border-gray-800 active:scale-[0.99] cursor-pointer transition-transform"
            >
              <div className="flex gap-4 w-full">
                <div className="size-20 rounded-2xl overflow-hidden bg-gray-50 shrink-0">
                  <img src={p.img_url} className="w-full h-full object-cover" alt={p.name} />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between py-1">
                  <div>
                    <p className="text-[15px] font-black truncate text-slate-800 dark:text-white leading-tight">{p.name}</p>
                    <p className="text-slate-400 text-[10px] font-black uppercase mt-1 tracking-wider">{p.qty} un. no estoque</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-base font-black text-primary">R$ {p.price}</span>
                    <div className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase ${p.qty === 0
                      ? 'bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500'
                      : p.qty <= 3
                        ? 'bg-red-50 text-red-500 dark:bg-red-900/20 dark:text-red-400'
                        : 'bg-[#f0fdf4] text-primary-dark dark:bg-green-900/20 dark:text-green-400'
                      }`}>
                      {p.qty === 0 ? 'Indisponível' : (p.qty <= 3 ? 'Baixo Estoque' : 'Disponível')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
        {!loading && filteredProducts.length === 0 && (
          <div className="py-20 text-center opacity-40">
            <span className="material-symbols-outlined text-5xl mb-2">inventory_2</span>
            <p className="text-sm font-bold">Nenhum produto encontrado</p>
          </div>
        )}
      </div>

      <button onClick={() => navigate('/inventory/new')} className="fixed bottom-24 right-6 size-14 bg-primary text-[#052e11] rounded-full shadow-lg shadow-primary/30 flex items-center justify-center z-30 active:scale-90 transition-transform">
        <span className="material-symbols-outlined text-[32px] font-bold">add</span>
      </button>

      {/* Action Sheet */}
      {selectedProduct && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={() => setSelectedProduct(null)}></div>

          <div className="relative w-full max-w-md bg-white rounded-t-[40px] shadow-2xl p-6 pb-12 flex flex-col animate-in slide-in-from-bottom duration-300 text-slate-900 border-t border-slate-50">
            {/* Handle bar */}
            <div className="w-12 h-1.5 bg-slate-100 rounded-full mx-auto mb-6 shrink-0"></div>

            {isDeleteConfirmOpen ? (
              // TELA DE CONFIRMAÇÃO DE EXCLUSÃO
              <div className="animate-in slide-in-from-right duration-200">
                <div className="text-center mb-8">
                  <div className="size-20 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="material-symbols-outlined text-4xl filled">delete_forever</span>
                  </div>
                  <h3 className="text-xl font-black text-slate-900">Excluir Produto?</h3>
                  <p className="text-sm text-slate-500 font-bold mt-2 px-4 leading-relaxed">
                    Você tem certeza que deseja excluir <br /> <span className="text-slate-800">"{selectedProduct.name}"</span>?
                    <br />Essa ação não pode ser desfeita.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setDeleteConfirmOpen(false)}
                    className="py-4 rounded-[24px] bg-slate-100 text-slate-500 font-black active:scale-95 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={executeDelete}
                    className="py-4 rounded-[24px] bg-red-500 text-white font-black shadow-lg shadow-red-200 active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined filled">delete</span>
                    Sim, Excluir
                  </button>
                </div>
              </div>
            ) : (
              // MENU NORMAL
              <>
                <div className="flex items-center gap-4 mb-8 px-2">
                  <div className="size-16 rounded-2xl overflow-hidden bg-slate-50 shrink-0 shadow-sm border border-slate-50">
                    <img src={selectedProduct.img_url} className="w-full h-full object-cover" alt={selectedProduct.name} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xl font-black leading-none truncate text-slate-900">{selectedProduct.name}</h3>
                    <p className="text-[11px] text-slate-400 font-black mt-2 uppercase tracking-widest">
                      {selectedProduct.qty} UNIDADES DISPONÍVEIS
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Editar Produto */}
                  <button
                    onClick={() => {
                      const id = selectedProduct.id;
                      setSelectedProduct(null);
                      navigate(`/inventory/edit/${id}`);
                    }}
                    className="flex items-center gap-4 w-full p-4 rounded-[28px] bg-[#f0f4f7] active:bg-slate-200 transition-colors group text-left"
                  >
                    <div className="flex items-center justify-center size-12 rounded-full bg-white text-[#13ec5b] shadow-sm shrink-0">
                      <span className="material-symbols-outlined filled text-[24px]">edit</span>
                    </div>
                    <div className="flex-1">
                      <p className="font-black text-base text-slate-800 leading-tight">Editar Produto</p>
                      <p className="text-[11px] text-slate-400 font-bold mt-1">Alterar nome, preço, foto...</p>
                    </div>
                    <span className="material-symbols-outlined text-slate-200">chevron_right</span>
                  </button>

                  {/* Ajustar Estoque */}
                  <div className="flex items-center justify-between w-full p-4 rounded-[28px] bg-[#f0f4f7] transition-all">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center justify-center size-12 rounded-full bg-white text-blue-500 shadow-sm shrink-0">
                        <span className="material-symbols-outlined filled text-[24px]">inventory_2</span>
                      </div>
                      <p className="font-black text-base text-slate-800">Ajustar Estoque</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => handleStockAdjustment(-1)}
                        className="size-10 flex items-center justify-center rounded-2xl bg-white shadow-sm active:scale-90 transition-all hover:bg-slate-50"
                      >
                        <span className="material-symbols-outlined text-xl font-bold">remove</span>
                      </button>
                      <span className="font-black text-2xl text-orange-500 min-w-[28px] text-center">{selectedProduct.qty}</span>
                      <button
                        onClick={() => handleStockAdjustment(1)}
                        className="size-10 flex items-center justify-center rounded-2xl bg-[#13ec5b] text-[#052e11] shadow-md active:scale-90 transition-all hover:brightness-105"
                      >
                        <span className="material-symbols-outlined text-xl font-bold">add</span>
                      </button>
                    </div>
                  </div>

                  {/* Botão Excluir que abre a confirmação */}
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="flex items-center gap-4 w-full p-4 rounded-[28px] bg-[#fff2f2] active:bg-[#ffe5e5] transition-all mt-2 group text-left"
                  >
                    <div className="flex items-center justify-center size-12 rounded-full bg-white text-[#d33a3a] shadow-sm shrink-0">
                      <span className="material-symbols-outlined filled text-[24px]">delete</span>
                    </div>
                    <p className="font-black text-base text-[#d33a3a]">Excluir Item</p>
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

export const ProductFormScreen: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Perfumaria');
  const [costPrice, setCostPrice] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState(1);
  const [imgPreview, setImgPreview] = useState<string | null>(null);
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (id) {
      const loadProduct = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from('products')
          .select('*')
          .eq('id', id)
          .eq('user_id', user.id)
          .single();

        if (error) {
          console.error('Error loading product:', error);
        } else if (data) {
          setName(data.name);
          setCategory(data.category || 'Perfumaria');
          setCostPrice(data.cost_price);
          setPrice(data.price);
          setQty(data.qty);
          setImgPreview(data.img_url);
        }
      };
      loadProduct();
    }
  }, [id]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const compressed = await compressImage(file);
      setImgFile(compressed as File);
      const reader = new FileReader();
      reader.onloadend = () => setImgPreview(reader.result as string);
      reader.readAsDataURL(compressed as Blob);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) return alert("O nome do produto é obrigatório.");
    setSaving(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      alert("Sessão expirada.");
      setSaving(false);
      return;
    }

    let img_url = imgPreview;

    if (imgFile) {
      const fileExt = imgFile.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `products/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(filePath, imgFile);

      if (uploadError) {
        console.error('Error uploading image:', uploadError);
        alert("Erro ao enviar imagem");
        setSaving(false);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('product-images')
        .getPublicUrl(filePath);

      img_url = publicUrlData.publicUrl;
    }

    const productData = {
      name,
      brand: '',
      category,
      qty,
      cost_price: costPrice || '0,00',
      price: price || '0,00',
      img_url: img_url || 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&h=400&fit=crop',
      user_id: user.id
    };

    if (id) {
      const { error } = await supabase
        .from('products')
        .update(productData)
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) alert("Erro ao salvar produto");
    } else {
      const { error } = await supabase
        .from('products')
        .insert([productData]);
      if (error) alert("Erro ao criar produto");
    }

    setSaving(false);
    navigate('/inventory');
  };

  return (
    <div className="bg-[#f8faf9] min-h-screen flex flex-col font-display text-slate-900 overflow-x-hidden">
      <header className="sticky top-0 z-50 bg-white border-b border-slate-100 px-4 h-16 flex items-center justify-between shadow-sm">
        <button onClick={() => navigate(-1)} className="flex size-10 items-center justify-center rounded-full hover:bg-slate-50 transition-colors">
          <span className="material-symbols-outlined text-slate-400">arrow_back</span>
        </button>
        <h1 className="text-lg font-black tracking-tight">{id ? 'Editar Produto' : 'Novo Produto'}</h1>
        <div className="size-10"></div>
      </header>

      <main className="flex-1 p-6 space-y-8 max-w-md mx-auto w-full pb-40">

        <section className="space-y-3">
          <label className="text-sm font-black text-[#1a2e22] ml-1">Nome do produto</label>
          <div className="relative group">
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full h-16 rounded-[24px] border border-slate-100 bg-white px-6 font-bold text-slate-800 placeholder:text-slate-300 focus:ring-2 focus:ring-primary/20 outline-none shadow-sm transition-all"
              placeholder="Ex: Kaiak Aventura"
            />
            <span className="absolute right-6 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-300 transform scale-x-[-1]">edit</span>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-4">
          <div className="space-y-3">
            <label className="text-sm font-black text-[#1a2e22] ml-1">Preço de custo</label>
            <div className="relative">
              <span className="absolute left-6 top-1/2 -translate-y-1/2 font-bold text-slate-400">R$</span>
              <input
                value={costPrice}
                onChange={e => setCostPrice(e.target.value)}
                className="w-full h-16 rounded-[24px] border border-slate-100 bg-white pl-14 pr-6 font-bold text-slate-400 focus:ring-2 focus:ring-primary/20 outline-none shadow-sm"
                placeholder="0,00"
              />
            </div>
          </div>
          <div className="space-y-3">
            <label className="text-sm font-black text-[#1a2e22] ml-1">Preço de venda</label>
            <div className="relative">
              <span className="absolute left-6 top-1/2 -translate-y-1/2 font-bold text-slate-400">R$</span>
              <input
                value={price}
                onChange={e => setPrice(e.target.value)}
                className="w-full h-16 rounded-[24px] border border-slate-100 bg-white pl-14 pr-6 font-bold text-slate-400 focus:ring-2 focus:ring-primary/20 outline-none shadow-sm"
                placeholder="0,00"
              />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <label className="text-sm font-black text-[#1a2e22]">Quantidade em estoque</label>
            <span className="bg-[#eefcf2] text-[#13ec5b] text-[10px] font-black px-3 py-1.5 rounded-xl uppercase tracking-wider">Unidades</span>
          </div>
          <div className="flex items-center justify-between bg-white rounded-[24px] border border-slate-100 p-2 shadow-sm h-18">
            <button
              onClick={() => setQty(Math.max(0, qty - 1))}
              className="size-14 flex items-center justify-center rounded-2xl bg-[#f8faf9] text-slate-900 active:scale-90 transition-all"
            >
              <span className="material-symbols-outlined font-black">remove</span>
            </button>
            <span className="text-2xl font-black text-slate-800">{qty}</span>
            <button
              onClick={() => setQty(qty + 1)}
              className="size-14 flex items-center justify-center rounded-2xl bg-primary text-[#052e11] shadow-lg shadow-primary/20 active:scale-90 transition-all"
            >
              <span className="material-symbols-outlined font-black">add</span>
            </button>
          </div>
        </section>

        <section className="space-y-3">
          <label className="text-sm font-black text-[#1a2e22] ml-1">Foto do Produto (Opcional)</label>
          <label className="w-full h-40 border-2 border-dashed border-slate-200 rounded-[32px] cursor-pointer bg-white overflow-hidden flex flex-col items-center justify-center relative shadow-sm group">
            {imgPreview ? (
              <img src={imgPreview} className="w-full h-full object-cover animate-in fade-in duration-300" />
            ) : (
              <div className="flex flex-col items-center text-slate-300 gap-2 group-hover:text-primary transition-colors">
                <span className="material-symbols-outlined text-4xl">add_a_photo</span>
                <p className="text-[10px] font-black uppercase tracking-widest">Toque para adicionar foto</p>
              </div>
            )}
            <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
          </label>
        </section>
      </main>

      <div className="fixed bottom-0 left-0 w-full p-6 bg-gradient-to-t from-[#f8faf9] via-[#f8faf9] to-transparent z-50">
        <button
          onClick={handleSave}
          disabled={saving}
          className={`w-full h-16 bg-primary text-[#052e11] font-black rounded-[24px] shadow-2xl shadow-primary/30 active:scale-95 transition-all flex items-center justify-center gap-2 text-lg ${saving ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <span className="material-symbols-outlined filled">{saving ? 'sync' : 'check_circle'}</span>
          {saving ? 'Salvando...' : (id ? 'Salvar Alterações' : 'Concluir Cadastro')}
        </button>
      </div>
    </div>
  );
};

