
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';

// Interfaces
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

interface Purchase {
   id: number;
   date: string;
   time?: string;
   items: string;
   total: string;
   status: 'paid' | 'pending';
   type?: 'sale' | 'payment';
   paymentType?: 'money' | 'card';
   paymentMode?: 'cash' | 'installments';
   installments?: number;
}

interface Client {
   id: number;
   name: string;
   phone: string;
   img_url?: string;
   initials?: string;
   debt: number;
   last_purchase: string;
   notes?: string;
   history: Purchase[];
}

interface CartItem extends Product {
   quantity: number;
}

export const NewSaleScreen: React.FC = () => {
   const navigate = useNavigate();

   const [availableProducts, setAvailableProducts] = useState<Product[]>([]);
   const [availableClients, setAvailableClients] = useState<Client[]>([]);

   const [selectedClient, setSelectedClient] = useState<Client | null>(null);
   const [cart, setCart] = useState<CartItem[]>([]);

   const [paymentType, setPaymentType] = useState<'money' | 'card'>('money');
   const [paymentMode, setPaymentMode] = useState<'cash' | 'installments'>('cash');
   const [installmentsCount, setInstallmentsCount] = useState(2);

   const [isShareModalOpen, setShareModalOpen] = useState(false);
   const [lastSaleSummary, setLastSaleSummary] = useState<any>(null);

   const getTodayYYYYMMDD = () => {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
   };

   const [saleDate, setSaleDate] = useState(getTodayYYYYMMDD());

   const [clientSearch, setClientSearch] = useState('');
   const [productSearch, setProductSearch] = useState('');
   const [isProductModalOpen, setProductModalOpen] = useState(false);
   const [isQuickClientOpen, setQuickClientOpen] = useState(false);

   const [quickClientName, setQuickClientName] = useState('');
   const [quickClientPhone, setQuickClientPhone] = useState('');

   const loadData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: products } = await supabase
         .from('products')
         .select('*')
         .eq('user_id', user.id);

      const { data: people } = await supabase
         .from('people')
         .select('*')
         .eq('user_id', user.id);

      // Mapping people to Client interface for compatibility
      const clients: Client[] = (people || []).map(p => ({
         id: p.id,
         name: p.name,
         phone: p.contact || '',
         debt: 0, // In a real system, debt would be calculated or stored
         last_purchase: '-',
         history: []
      }));

      setAvailableProducts(products || []);
      setAvailableClients(clients);
   };

   useEffect(() => {
      loadData();
   }, []);

   const filteredClients = useMemo(() => {
      const term = clientSearch.toLowerCase().trim();
      if (!term) return [];
      return availableClients.filter(c => c.name.toLowerCase().includes(term));
   }, [clientSearch, availableClients]);

   const filteredProducts = useMemo(() => {
      const term = productSearch.toLowerCase().trim();
      const inStock = availableProducts.filter(p => (p.qty || 0) > 0);
      if (!term) return inStock;
      return inStock.filter(p => p.name.toLowerCase().includes(term) || (p.brand && p.brand.toLowerCase().includes(term)));
   }, [productSearch, availableProducts]);

   const addToCart = (product: Product) => {
      const existing = cart.find(item => item.id === product.id);
      if (existing) {
         setCart(cart.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item));
      } else {
         setCart([...cart, { ...product, quantity: 1 }]);
      }
      setProductModalOpen(false);
      setProductSearch('');
   };

   const removeFromCart = (id: number) => setCart(cart.filter(item => item.id !== id));
   const updateQuantity = (id: number, delta: number) => {
      setCart(cart.map(item => item.id === id ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item));
   };

   const totalValue = useMemo(() => {
      return cart.reduce((acc, item) => acc + (parseFloat(item.price.replace(',', '.')) * item.quantity), 0);
   }, [cart]);

   const handleRegisterSale = async () => {
      if (!selectedClient) return alert("Selecione um cliente para continuar.");
      if (cart.length === 0) return alert("O carrinho está vazio.");

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return alert("Sessão expirada.");


      const totalDot = totalValue.toFixed(2);
      const totalStr = totalValue.toFixed(2).replace('.', ',');

      const isPaid = paymentType === 'card' || (paymentType === 'money' && paymentMode === 'cash');
      const status = isPaid ? 'paid' : 'pending';

      // Register sale in Supabase
      const { data: saleData, error: saleError } = await supabase.from('sales').insert({
         product_id: cart[0].id,
         person_id: selectedClient.id,
         qty: cart.reduce((acc, i) => acc + i.quantity, 0),
         total_price: totalDot,
         date: new Date(saleDate).toISOString(),
         user_id: user.id,
         status: status,
         payment_type: paymentType,
         payment_mode: paymentMode,
         installments: paymentMode === 'installments' ? installmentsCount : 1
      }).select().single();

      if (saleError) {
         alert("Erro ao registrar venda");
         return;
      }

      // If sale is paid at registration, record a payment as well
      if (status === 'paid') {
         await supabase.from('payments').insert({
            person_id: selectedClient.id,
            amount: totalDot,
            date: new Date(saleDate).toISOString(),
            user_id: user.id
         });
      }

      // Update product quantities
      for (const item of cart) {
         await supabase.from('products').update({
            qty: Math.max(0, item.qty - item.quantity)
         })
            .eq('id', item.id)
            .eq('user_id', user.id);
      }

      setLastSaleSummary({
         clientName: selectedClient.name,
         clientPhone: selectedClient.phone,
         date: new Date(saleDate).toLocaleDateString(),
         total: totalStr,
         items: cart,
         paymentType: paymentType === 'card' ? 'Cartão' : 'Dinheiro',
         paymentMode: paymentMode === 'cash' ? 'À Vista' : 'Parcelado',
         installments: paymentMode === 'installments' ? installmentsCount : 1
      });

      setShareModalOpen(true);
   };

   const generatePDFSaleReceipt = (data: any) => {
      const { jsPDF } = (window as any).jspdf;
      const doc = new jsPDF();
      const storeName = 'Minha Loja';

      doc.setFont("helvetica", "bold");
      doc.setFontSize(22);
      doc.setTextColor(19, 236, 91);
      doc.text(storeName.toUpperCase(), 105, 20, { align: 'center' });

      doc.setFontSize(10);
      doc.setTextColor(150, 150, 150);
      doc.text("--------------------------------------------------------------------------------------------------", 105, 30, { align: 'center' });

      doc.setFontSize(16);
      doc.setTextColor(50, 50, 50);
      doc.text("COMPROVANTE DE VENDA", 105, 45, { align: 'center' });

      doc.setFontSize(11);
      doc.text(`Data: ${data.date}`, 20, 60);
      doc.text(`Cliente: ${data.clientName}`, 20, 70);

      doc.setDrawColor(240, 240, 240);
      doc.line(20, 80, 190, 80);

      doc.setFontSize(14);
      doc.text("ITENS DA COMPRA", 20, 95);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      let y = 110;
      data.items.forEach((item: CartItem) => {
         doc.text(`${item.quantity}x ${item.name}`, 20, y);
         doc.text(`R$ ${item.price}`, 190, y, { align: 'right' });
         y += 8;
      });

      y += 10;
      doc.setDrawColor(240, 240, 240);
      doc.line(20, y, 190, y);
      y += 15;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text("TOTAL DA VENDA", 20, y);
      doc.setTextColor(19, 236, 91);
      doc.text(`R$ ${data.total}`, 190, y, { align: 'right' });

      y += 10;
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.setFont("helvetica", "normal");
      doc.text(`Pagamento: ${data.paymentType} (${data.paymentMode}${data.installments > 1 ? ` - ${data.installments}x` : ''})`, 20, y);

      y += 20;
      doc.setFontSize(12);
      doc.setTextColor(80, 80, 80);
      doc.text("Obrigado pela preferência!", 105, y, { align: 'center' });

      doc.save(`Comprovante_Venda_${data.clientName.replace(/\s/g, '_')}.pdf`);
   };

   const handleSendReceipt = () => {
      if (!lastSaleSummary) return;

      // 1. GERA O PDF
      generatePDFSaleReceipt(lastSaleSummary);

      // 2. ABRE O WHATSAPP COM A MENSAGEM
      const message = `Olá ${lastSaleSummary.clientName}! 👋\n\nAcabei de gerar o seu *Comprovante de Venda* em PDF no valor de *R$ ${lastSaleSummary.total}*.\n\nO arquivo já foi salvo no meu aparelho e estou te enviando em anexo agora mesmo. 🛍️✨`;

      const cleanPhone = lastSaleSummary.clientPhone.replace(/\D/g, '');
      const finalPhone = cleanPhone.length <= 11 ? '55' + cleanPhone : cleanPhone;

      window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(message)}`, '_blank');
      navigate('/dashboard');
   };

   const handleQuickClientSave = async () => {
      if (!quickClientName.trim()) return alert("Nome do cliente é obrigatório.");

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return alert("Sessão expirada.");

      const { data: newPerson, error } = await supabase.from('people').insert({
         name: quickClientName,
         contact: quickClientPhone,
         type: 'client',
         user_id: user.id
      }).select().single();

      if (error) {
         alert("Erro ao criar cliente");
         return;
      }

      const newClient: Client = {
         id: newPerson.id,
         name: newPerson.name,
         phone: newPerson.contact || '',
         debt: 0,
         last_purchase: '-',
         history: []
      };

      setAvailableClients([...availableClients, newClient]);
      setSelectedClient(newClient);
      setClientSearch(newClient.name);

      setQuickClientOpen(false);
      setQuickClientName('');
      setQuickClientPhone('');
   };

   const OptionButton = ({ label, icon, isActive, onClick }: any) => (
      <button
         onClick={onClick}
         className={`flex items-center justify-center gap-2 py-4 rounded-2xl text-sm font-black transition-all border-2 w-full active:scale-95 ${isActive
            ? 'bg-green-50 border-primary text-primary-dark shadow-sm'
            : 'bg-white border-slate-50 text-slate-400'
            }`}
      >
         <span className={`material-symbols-outlined text-[20px] ${isActive ? 'filled' : ''}`}>
            {icon}
         </span>
         {label}
      </button>
   );

   return (
      <div className="bg-[#f8faf9] h-screen flex flex-col font-display text-slate-900 overflow-hidden">
         <header className="shrink-0 bg-white border-b border-slate-100 px-4 h-16 flex items-center justify-between shadow-sm z-50">
            <button onClick={() => navigate('/dashboard')} className="p-2 text-slate-400 active:scale-90 transition-transform">
               <span className="material-symbols-outlined text-[28px]">close</span>
            </button>
            <h1 className="text-lg font-black tracking-tight">Nova Venda</h1>
            <button onClick={() => { setSelectedClient(null); setCart([]); setClientSearch(''); }} className="text-sm font-black text-green-500">Limpar</button>
         </header>

         <main className="flex-1 overflow-y-auto p-5 no-scrollbar pb-10">
            <div className="max-w-md mx-auto w-full space-y-8">
               <section className="space-y-4">
                  <div className="flex items-center gap-2 text-slate-800">
                     <span className="material-symbols-outlined filled text-primary">person</span>
                     <h3 className="font-black text-base">Cliente</h3>
                  </div>
                  <div className="relative">
                     <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                        <span className="material-symbols-outlined">search</span>
                     </div>
                     <input
                        value={clientSearch}
                        onChange={(e) => { setClientSearch(e.target.value); if (selectedClient) setSelectedClient(null); }}
                        className="w-full bg-white border border-slate-200 rounded-2xl py-4 pl-12 pr-12 text-sm focus:ring-2 focus:ring-primary/20 outline-none shadow-sm"
                        placeholder="Buscar cliente..."
                     />
                     <button onClick={() => setQuickClientOpen(true)} className="absolute right-4 top-1/2 -translate-y-1/2 text-primary active:scale-110 transition-transform">
                        <span className="material-symbols-outlined filled text-[32px]">add_circle</span>
                     </button>
                     {clientSearch && !selectedClient && filteredClients.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 z-[100] overflow-hidden">
                           {filteredClients.map(c => (
                              <div key={c.id} onClick={() => { setSelectedClient(c); setClientSearch(c.name); }} className="p-4 border-b border-slate-50 last:border-0 active:bg-primary/5 flex items-center justify-between cursor-pointer">
                                 <div className="flex items-center gap-3">
                                    <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center text-[11px] font-black text-primary">{c.initials || c.name.substring(0, 2).toUpperCase()}</div>
                                    <span className="font-bold text-sm">{c.name}</span>
                                 </div>
                                 {c.debt > 0 && <span className="text-[10px] bg-red-50 text-red-500 px-2 py-1 rounded-lg font-black">Deve R$ {c.debt.toFixed(2)}</span>}
                              </div>
                           ))}
                        </div>
                     )}
                  </div>
               </section>

               <section className="space-y-4">
                  <div className="flex items-center justify-between">
                     <div className="flex items-center gap-2 text-slate-800">
                        <span className="material-symbols-outlined filled text-primary">shopping_bag</span>
                        <h3 className="font-black text-base">Produtos</h3>
                     </div>
                     <button onClick={() => setProductModalOpen(true)} className="flex items-center gap-1 text-primary text-sm font-black active:opacity-60">
                        <span className="material-symbols-outlined text-sm">add</span> Adicionar
                     </button>
                  </div>
                  <div className="space-y-3">
                     {cart.map((item) => (
                        <div key={item.id} className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 flex items-center gap-4">
                           <div className="size-16 rounded-2xl bg-slate-50 overflow-hidden shrink-0 border border-slate-50">
                              <img src={item.img_url} className="w-full h-full object-cover" />
                           </div>
                           <div className="flex-1 min-w-0">
                              <div className="flex justify-between items-start">
                                 <p className="text-sm font-black truncate pr-2">{item.name}</p>
                                 <button onClick={() => removeFromCart(item.id)} className="text-red-400"><span className="material-symbols-outlined text-xl">delete</span></button>
                              </div>
                              <p className="text-[11px] font-bold text-primary mt-0.5">R$ {item.price} un.</p>
                              <div className="flex items-center justify-between mt-3">
                                 <div className="flex items-center bg-slate-50 rounded-xl p-1 border border-slate-100">
                                    <button onClick={() => updateQuantity(item.id, -1)} className="size-8 flex items-center justify-center rounded-lg bg-white shadow-sm text-slate-400"><span className="material-symbols-outlined text-base">remove</span></button>
                                    <span className="w-10 text-center text-sm font-black">{item.quantity}</span>
                                    <button onClick={() => updateQuantity(item.id, 1)} className="size-8 flex items-center justify-center rounded-lg bg-primary/10 text-primary"><span className="material-symbols-outlined text-base">add</span></button>
                                 </div>
                                 <p className="text-base font-black">R$ {(parseFloat(item.price.replace(',', '.')) * item.quantity).toFixed(2).replace('.', ',')}</p>
                              </div>
                           </div>
                        </div>
                     ))}
                     {cart.length === 0 && (
                        <div className="py-10 text-center opacity-40 bg-white rounded-3xl border border-dashed border-slate-200">
                           <p className="text-sm font-bold">Carrinho vazio</p>
                        </div>
                     )}
                  </div>
               </section>

               <section className="space-y-4">
                  <div className="flex items-center gap-2 text-slate-800">
                     <span className="material-symbols-outlined filled text-primary">payments</span>
                     <h3 className="font-black text-base">Pagamento</h3>
                  </div>
                  <div className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100 space-y-8">
                     <div className="space-y-4">
                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Tipo</p>
                        <div className="grid grid-cols-2 gap-4">
                           <OptionButton label="Dinheiro" icon="payments" isActive={paymentType === 'money'} onClick={() => setPaymentType('money')} />
                           <OptionButton label="Cartão" icon="credit_card" isActive={paymentType === 'card'} onClick={() => setPaymentType('card')} />
                        </div>
                     </div>
                     <div className="space-y-4">
                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Modo</p>
                        <div className="grid grid-cols-2 gap-4">
                           <OptionButton label="À Vista" icon="attach_money" isActive={paymentMode === 'cash'} onClick={() => setPaymentMode('cash')} />
                           <OptionButton label="Parcelado" icon="calendar_month" isActive={paymentMode === 'installments'} onClick={() => setPaymentMode('installments')} />
                        </div>
                     </div>
                     {paymentMode === 'installments' && (
                        <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                           <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Número de Parcelas</p>
                           <div className="flex justify-between items-center bg-slate-50 p-2 rounded-2xl">
                              {[1, 2, 3, 4, 5, 6].map(num => (
                                 <button
                                    key={num}
                                    onClick={() => setInstallmentsCount(num)}
                                    className={`size-10 rounded-xl flex items-center justify-center font-black text-sm transition-all ${installmentsCount === num ? 'bg-primary text-[#052e11] shadow-md scale-110' : 'text-slate-400 hover:text-slate-600'}`}
                                 >
                                    {num}x
                                 </button>
                              ))}
                           </div>
                        </div>
                     )}
                     <div className="space-y-4">
                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Data da Venda</p>
                        <div className="relative">
                           <span className="absolute left-4 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400">event</span>
                           <input type="date" value={saleDate} onChange={e => setSaleDate(e.target.value)} className="w-full bg-slate-50 border-0 rounded-2xl py-4 pl-12 pr-4 text-sm font-bold focus:ring-2 focus:ring-primary" />
                        </div>
                     </div>
                  </div>
               </section>
            </div>
         </main>

         <footer className="shrink-0 bg-white border-t border-slate-100 p-6 shadow-[0_-20px_40px_rgba(0,0,0,0.06)] z-50">
            <div className="max-w-md mx-auto w-full">
               <div className="flex items-center justify-between mb-5">
                  <div className="min-w-0 pr-4">
                     <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-0.5">Total a receber</p>
                     <p className={`font-black tracking-tighter truncate leading-none ${totalValue > 999 ? 'text-2xl' : 'text-3xl'}`}>
                        R$ {totalValue.toFixed(2).replace('.', ',')}
                     </p>
                  </div>
                  {paymentMode === 'installments' && totalValue > 0 && (
                     <div className="text-right shrink-0">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Em {installmentsCount}x de</p>
                        <p className="text-base font-black text-slate-700">R$ {(totalValue / installmentsCount).toFixed(2).replace('.', ',')}</p>
                     </div>
                  )}
               </div>
               <button onClick={handleRegisterSale} className="w-full bg-primary hover:brightness-105 active:scale-[0.98] text-[#052e11] font-black h-16 rounded-[24px] flex items-center justify-center gap-3 text-lg shadow-lg shadow-primary/30 transition-all">
                  <span className="material-symbols-outlined text-2xl filled">check_circle</span>
                  Registrar Venda
               </button>
            </div>
         </footer>

         {isShareModalOpen && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md">
               <div className="bg-white w-full max-w-sm rounded-[40px] p-8 shadow-2xl animate-in zoom-in-95 duration-300 text-center">
                  <div className="size-24 bg-green-50 text-primary rounded-full flex items-center justify-center mx-auto mb-6">
                     <span className="material-symbols-outlined text-6xl filled animate-bounce">check_circle</span>
                  </div>
                  <h2 className="text-2xl font-black text-slate-900 mb-2">Venda Registrada!</h2>
                  <p className="text-sm text-slate-500 font-bold mb-8 leading-relaxed px-4">
                     Deseja enviar o comprovante de venda para <span className="text-slate-900">"{lastSaleSummary?.clientName}"</span> agora?
                  </p>

                  <div className="bg-slate-50 rounded-3xl p-5 mb-8 text-left space-y-3">
                     <div className="flex justify-between text-[11px] font-black uppercase text-slate-300 tracking-widest">
                        <span>Resumo</span>
                        <span>{lastSaleSummary?.date}</span>
                     </div>
                     <p className="text-sm font-bold text-slate-700 line-clamp-2">{lastSaleSummary?.items.map((i: any) => `${i.quantity}x ${i.name}`).join(', ')}</p>
                     <div className="flex justify-between items-end pt-2 border-t border-slate-100">
                        <div>
                           <p className="text-[9px] font-black text-slate-400 uppercase">Pagamento</p>
                           <p className="text-xs font-black text-slate-800">{lastSaleSummary?.paymentType} - {lastSaleSummary?.paymentMode}</p>
                        </div>
                        <p className="text-xl font-black text-primary">R$ {lastSaleSummary?.total}</p>
                     </div>
                  </div>

                  <div className="space-y-3">
                     <button
                        onClick={handleSendReceipt}
                        className="w-full bg-[#25d366] text-white font-black h-16 rounded-[24px] flex items-center justify-center gap-3 shadow-lg shadow-green-100 active:scale-95 transition-all"
                     >
                        <span className="material-symbols-outlined filled">send</span>
                        Sim, Enviar Agora
                     </button>
                     <button
                        onClick={() => navigate('/dashboard')}
                        className="w-full h-14 font-black text-slate-400 active:scale-95 transition-all"
                     >
                        Não, depois
                     </button>
                  </div>
               </div>
            </div>
         )}

         {isProductModalOpen && (
            <div className="fixed inset-0 z-[100] flex items-end justify-center">
               <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setProductModalOpen(false)}></div>
               <div className="relative w-full max-w-md h-[80vh] bg-white rounded-t-[40px] p-6 flex flex-col animate-in slide-in-from-bottom duration-300">
                  <div className="w-12 h-1.5 bg-slate-100 rounded-full mx-auto mb-6 shrink-0"></div>
                  <h3 className="text-xl font-black mb-4">Selecione o Produto</h3>
                  <div className="relative mb-6 shrink-0">
                     <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 material-symbols-outlined">search</span>
                     <input autoFocus value={productSearch} onChange={(e) => setProductSearch(e.target.value)} className="w-full bg-slate-50 border-0 rounded-2xl py-4 pl-12 pr-4 text-sm font-bold focus:ring-2 focus:ring-primary/20" placeholder="Qual produto deseja?" />
                  </div>
                  <div className="flex-1 overflow-y-auto space-y-2 no-scrollbar pb-10">
                     {filteredProducts.map(p => (
                        <div key={p.id} onClick={() => addToCart(p)} className="p-4 rounded-3xl bg-white border border-slate-50 active:bg-slate-50 flex items-center justify-between transition-colors shadow-sm cursor-pointer hover:border-primary/20">
                           <div className="flex items-center gap-3">
                              <img src={p.img_url} className="size-12 rounded-xl object-cover shrink-0" />
                              <div>
                                 <p className="text-sm font-bold truncate w-44">{p.name}</p>
                                 <p className="text-[10px] text-slate-400 font-bold uppercase">{p.brand} • {p.qty} no estoque</p>
                              </div>
                           </div>
                           <span className="font-black text-sm text-primary">R$ {p.price}</span>
                        </div>
                     ))}
                  </div>
               </div>
            </div>
         )}

         {isQuickClientOpen && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
               <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setQuickClientOpen(false)}></div>
               <div className="relative w-full max-w-sm bg-white rounded-[32px] p-8 shadow-2xl animate-in zoom-in-95 duration-200">
                  <h3 className="text-xl font-black text-center mb-6">Novo Cliente</h3>
                  <div className="space-y-4 mb-8">
                     <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block px-1">Nome</label>
                        <input autoFocus value={quickClientName} onChange={e => setQuickClientName(e.target.value)} className="w-full bg-slate-50 border-0 rounded-xl py-4 px-4 text-sm font-bold focus:ring-2 focus:ring-primary shadow-inner" placeholder="Nome do cliente" />
                     </div>
                     <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block px-1">WhatsApp</label>
                        <input value={quickClientPhone} onChange={e => setQuickClientPhone(e.target.value)} className="w-full bg-slate-50 border-0 rounded-xl py-4 px-4 text-sm font-bold focus:ring-2 focus:ring-primary shadow-inner" placeholder="(00) 00000-0000" />
                     </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                     <button onClick={() => setQuickClientOpen(false)} className="py-4 rounded-2xl font-black text-slate-400 bg-slate-50 active:scale-95 transition-all">Sair</button>
                     <button onClick={handleQuickClientSave} className="py-4 rounded-2xl font-black bg-primary text-[#052e11] shadow-lg shadow-primary/20 active:scale-95 transition-all">Salvar</button>
                  </div>
               </div>
            </div>
         )}
      </div>
   );
};

export const SalesHistoryScreen: React.FC = () => {
   const navigate = useNavigate();
   const [sales, setSales] = useState<any[]>([]);
   const [loading, setLoading] = useState(true);

   useEffect(() => {
      const loadSales = async () => {
         setLoading(true);
         const { data: { user } } = await supabase.auth.getUser();
         if (!user) {
            setLoading(false);
            return;
         }

         const { data, error } = await supabase
            .from('sales')
            .select('*, products(name, img_url), people(name)')
            .eq('user_id', user.id)
            .order('date', { ascending: false });

         if (error) {
            console.error('Error loading sales:', error);
         } else {
            setSales(data || []);
         }
         setLoading(false);
      };
      loadSales();
   }, []);

   return (
      <div className="bg-[#f8faf9] text-slate-900 dark:text-white min-h-screen pb-32 font-display">
         <header className="sticky top-0 z-50 bg-white dark:bg-surface-dark shadow-sm px-4 py-6 flex items-center justify-between">
            <button onClick={() => navigate('/dashboard')} className="p-2"><span className="material-symbols-outlined">arrow_back</span></button>
            <h2 className="text-lg font-black tracking-tight">Vendas</h2>
            <button onClick={() => navigate('/sales/new')} className="p-2 text-primary"><span className="material-symbols-outlined filled">add_circle</span></button>
         </header>
         <div className="p-4 space-y-3">
            {loading ? (
               <p className="text-center py-10 opacity-40">Carregando vendas...</p>
            ) : (
               sales.map(sale => (
                  <div key={sale.id} onClick={() => navigate(`/sales/details/${sale.id}`)} className="bg-white dark:bg-surface-dark p-4 rounded-3xl shadow-sm border border-slate-50 dark:border-slate-800 flex items-center justify-between gap-4 cursor-pointer active:scale-95 transition-all overflow-hidden">
                     <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
                        <div className="size-14 rounded-full bg-primary/10 flex items-center justify-center font-black text-primary text-xs shrink-0 overflow-hidden border border-primary/5">
                           {sale.products?.img_url ? <img src={sale.products.img_url} className="w-full h-full object-cover" /> : <span className="material-symbols-outlined">shopping_bag</span>}
                        </div>
                        <div className="min-w-0 flex-1">
                           <p className="text-sm font-black truncate text-slate-800 dark:text-white leading-tight uppercase">{sale.products?.name || 'Venda'}</p>
                           <p className="text-[10px] text-slate-400 font-bold mt-1 line-clamp-1">{sale.qty} unidades • {sale.people?.name || 'Venda Rápida'}</p>
                           <div className="flex justify-between items-center mt-2">
                              <div className="flex items-center gap-1.5">
                                 <div className={`size-1.5 rounded-full ${sale.status === 'paid' ? 'bg-primary' : 'bg-orange-500'}`}></div>
                                 <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                    {sale.status === 'paid' ? 'Pago' : 'Pendente'}
                                 </span>
                              </div>
                              <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">{new Date(sale.date).toLocaleDateString()}</p>
                           </div>
                        </div>
                     </div>
                     <div className="text-right shrink-0">
                        <p className="text-base font-black whitespace-nowrap">R$ {sale.total_price}</p>
                     </div>
                  </div>
               ))
            )}
            {!loading && sales.length === 0 && (
               <div className="py-20 text-center opacity-30">
                  <span className="material-symbols-outlined text-5xl">receipt_long</span>
                  <p className="font-bold mt-2">Nenhuma venda encontrada</p>
               </div>
            )}
         </div>
      </div>
   );
};

export const SaleDetailScreen: React.FC = () => {
   const navigate = useNavigate();
   const { id } = useParams();
   const [sale, setSale] = useState<any>(null);

   useEffect(() => {
      if (id) {
         const loadSale = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data, error } = await supabase
               .from('sales')
               .select('*, products(*), people(name, contact), payment_type, payment_mode, installments')
               .eq('id', id)
               .eq('user_id', user.id)
               .single();
            if (error) {
               console.error('Error loading sale:', error);
            } else {
               setSale(data);
            }
         };
         loadSale();
      }
   }, [id]);

   const handleShareAction = () => {
      if (!sale) return;

      const summary = {
         clientName: sale.people?.name || 'Cliente',
         clientPhone: sale.people?.contact || '',
         date: new Date(sale.date).toLocaleDateString(),
         total: sale.total_price.replace('.', ','),
         items: [{ name: sale.products?.name, quantity: sale.qty, price: sale.products?.price }],
         paymentType: sale.payment_type === 'card' ? 'Cartão' : 'Dinheiro',
         paymentMode: sale.payment_mode === 'cash' ? 'À Vista' : 'Parcelado',
         installments: sale.installments || 1
      };

      // 1. GERA O PDF (Usando a mesma lógica)
      const { jsPDF } = (window as any).jspdf;
      const doc = new jsPDF();
      const storeName = 'Minha Loja';

      doc.setFont("helvetica", "bold");
      doc.setFontSize(22);
      doc.setTextColor(19, 236, 91);
      doc.text(storeName.toUpperCase(), 105, 20, { align: 'center' });

      doc.setFontSize(10);
      doc.setTextColor(150, 150, 150);
      doc.text("--------------------------------------------------------------------------------------------------", 105, 30, { align: 'center' });

      doc.setFontSize(16);
      doc.setTextColor(50, 50, 50);
      doc.text("COMPROVANTE DE VENDA", 105, 45, { align: 'center' });

      doc.setFontSize(11);
      doc.text(`Data: ${summary.date}`, 20, 60);
      doc.text(`Cliente: ${summary.clientName}`, 20, 70);

      doc.setDrawColor(240, 240, 240);
      doc.line(20, 80, 190, 80);

      doc.setFontSize(14);
      doc.text("ITENS DA COMPRA", 20, 95);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      let y = 110;
      summary.items.forEach((item: any) => {
         doc.text(`${item.quantity}x ${item.name}`, 20, y);
         doc.text(`R$ ${item.price}`, 190, y, { align: 'right' });
         y += 8;
      });

      y += 10;
      doc.setDrawColor(240, 240, 240);
      doc.line(20, y, 190, y);
      y += 15;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text("TOTAL DA VENDA", 20, y);
      doc.setTextColor(19, 236, 91);
      doc.text(`R$ ${summary.total}`, 190, y, { align: 'right' });

      y += 10;
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.setFont("helvetica", "normal");
      doc.text(`Pagamento: ${summary.paymentType} (${summary.paymentMode}${summary.installments > 1 ? ` - ${summary.installments}x` : ''})`, 20, y);

      doc.save(`Comprovante_Venda_${summary.clientName.replace(/\s/g, '_')}.pdf`);

      // 2. WHATSAPP
      if (summary.clientPhone) {
         const message = `Olá ${summary.clientName}! 👋\n\nAcabei de gerar o seu *Comprovante de Venda* em PDF no valor de *R$ ${summary.total}*.\n\nO arquivo já foi salvo no meu aparelho e estou te enviando em anexo agora mesmo. 🛍️✨`;
         const cleanPhone = summary.clientPhone.replace(/\D/g, '');
         const finalPhone = cleanPhone.length <= 11 ? '55' + cleanPhone : cleanPhone;
         window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(message)}`, '_blank');
      } else {
         alert("Nota salva no dispositivo. O cliente não possui telefone cadastrado para envio automático.");
      }
   };


   const handleMarkAsPaid = async () => {
      if (!sale) return;

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
         .from('sales')
         .update({ status: 'paid' })
         .eq('id', sale.id)
         .eq('user_id', user.id);

      if (error) {
         console.error('Error updating sale status:', error);
         alert('Erro ao atualizar status.');
      } else {
         // Record the payment in the 'payments' table for consistency
         await supabase.from('payments').insert({
            person_id: sale.person_id,
            amount: sale.total_price.replace(',', '.'),
            date: new Date().toISOString(),
            user_id: user.id
         });

         setSale({ ...sale, status: 'paid' });

         // Trigger sharing action
         if (confirm('Venda marcada como paga! Deseja enviar o comprovante agora?')) {
            handleShareAction();
         }
      }
   };

   if (!sale) return <div className="p-10 text-center">Venda não encontrada.</div>;

   return (
      <div className="bg-[#f8faf9] dark:bg-background-dark min-h-screen font-display flex flex-col text-slate-900 dark:text-white overflow-x-hidden">
         <header className="sticky top-0 z-50 bg-white dark:bg-surface-dark shadow-sm px-4 h-16 flex items-center justify-between shrink-0">
            <button onClick={() => navigate(-1)} className="p-2 text-slate-400 active:scale-90 transition-transform"><span className="material-symbols-outlined text-[28px]">arrow_back</span></button>
            <h1 className="text-lg font-black tracking-tight">Detalhes da Venda</h1>
            <div className="size-10"></div>
         </header>

         <main className="flex-1 overflow-y-auto p-6 space-y-8 pb-32">
            <div className="text-center space-y-4">
               <div className={`mx-auto size-24 rounded-full ${sale.status === 'paid' ? 'bg-primary/20 text-primary' : 'bg-orange-100 text-orange-500'} flex items-center justify-center shadow-lg`}>
                  <span className="material-symbols-outlined text-5xl filled">{sale.status === 'paid' ? 'check_circle' : 'pending'}</span>
               </div>
               <div>
                  <h2 className={`text-2xl font-black ${sale.status === 'paid' ? 'text-primary-dark' : 'text-orange-600'}`}>
                     {sale.status === 'paid' ? 'Venda Concluída' : 'Pagamento Pendente'}
                  </h2>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Registrada em {new Date(sale.date).toLocaleString()}</p>
               </div>
            </div>


            <section className="bg-white dark:bg-surface-dark rounded-[32px] p-6 shadow-sm border border-slate-50 dark:border-gray-800 space-y-4">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Produto</p>
               <div className="flex items-center gap-4">
                  <div className="size-14 rounded-full bg-slate-100 dark:bg-gray-800 flex items-center justify-center overflow-hidden shrink-0">
                     <img src={sale.products?.img_url} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                     <p className="font-black text-lg truncate uppercase">{sale.products?.name}</p>
                     <p className="text-sm font-bold text-slate-400">{sale.qty} unidades</p>
                  </div>
               </div>
            </section>

            <section className="bg-white dark:bg-surface-dark rounded-[32px] p-6 shadow-sm border border-slate-50 dark:border-gray-800 space-y-4">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Pagamento</p>
               <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-slate-400 uppercase">Status</span>
                  <span className={`text-xs font-black px-3 py-1.5 rounded-full uppercase tracking-widest ${sale.status === 'paid' ? 'bg-primary/10 text-primary' : 'bg-orange-50/50 text-orange-500'}`}>
                     {sale.status === 'paid' ? 'Pago' : 'Pendente'}
                  </span>
               </div>
               <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-slate-400 uppercase">Modo</span>
                  <span className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">
                     {sale.payment_type ? (
                        `${sale.payment_type === 'card' ? 'Cartão' : 'Dinheiro'} - ${sale.payment_mode === 'cash' ? 'À Vista' : `${sale.installments}x`}`
                     ) : '-'}
                  </span>
               </div>
               <div className="pt-2 flex justify-between items-center border-t border-slate-50 dark:border-gray-800">
                  <span className="text-sm font-black text-slate-400">Total da Venda</span>
                  <span className="text-2xl font-black text-slate-900 dark:text-white">R$ {sale.total_price}</span>
               </div>
            </section>

            <section className="bg-white dark:bg-surface-dark rounded-[32px] p-6 shadow-sm border border-slate-50 dark:border-gray-800 space-y-4">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Cliente</p>
               <div className="flex items-center gap-4">
                  <div className="size-12 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center font-black text-xs">
                     {sale.people?.name?.substring(0, 2).toUpperCase() || 'VR'}
                  </div>
                  <p className="font-black text-base uppercase">{sale.people?.name || 'Venda Rápida'}</p>
               </div>
            </section>
         </main>

         <footer className="shrink-0 bg-white dark:bg-surface-dark border-t border-slate-100 dark:border-gray-800 p-6 z-50">

            <div className="max-w-md mx-auto w-full space-y-3">
               {sale.status === 'pending' && (
                  <button onClick={handleMarkAsPaid} className="w-full h-16 rounded-[24px] font-black bg-primary text-white shadow-lg shadow-primary/20 flex items-center justify-center gap-3 text-lg active:scale-95 transition-all mb-4">
                     <span className="material-symbols-outlined filled">payments</span>
                     Marcar como Pago
                  </button>
               )}
               <button onClick={handleShareAction} className="w-full h-16 rounded-[24px] font-black bg-[#25d366] text-white shadow-lg shadow-green-100 flex items-center justify-center gap-3 text-lg active:scale-95 transition-all">
                  <span className="material-symbols-outlined filled">share</span>
                  Enviar Comprovante
               </button>

               <button onClick={() => navigate('/dashboard')} className="w-full h-14 rounded-[24px] font-black bg-slate-50 dark:bg-gray-800 text-slate-400 flex items-center justify-center gap-3 text-sm active:scale-95 transition-all">
                  Voltar ao Início
               </button>
            </div>
         </footer>
      </div>
   );
};
