
import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { BottomNav } from '../components/BottomNav';
import { supabase } from '../lib/supabase';

// Tipagem dos dados
interface Purchase {
  id: number;
  date: string;
  items: string;
  total: string;
  status: 'paid' | 'pending';
  type?: 'sale' | 'payment';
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

export const ClientListScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [isDeleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isPaymentModalOpen, setPaymentModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');

  const [isShareReceiptOpen, setShareReceiptOpen] = useState(false);
  const [lastPaymentData, setLastPaymentData] = useState<any>(null);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const loadClients = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const [peopleRes, salesRes, paymentsRes] = await Promise.all([
      supabase.from('people').select('*').eq('user_id', user.id).eq('type', 'client'),
      supabase.from('sales').select('*, products(name)').eq('user_id', user.id).order('date', { ascending: false }),
      supabase.from('payments').select('*').eq('user_id', user.id).order('date', { ascending: false })
    ]);

    if (peopleRes.error) {
      console.error('Error loading people:', peopleRes.error);
      setLoading(false);
      return;
    }

    const sales = salesRes.data || [];
    const payments = paymentsRes.data || [];

    const getInitials = (n: string) => {
      const parts = n.trim().split(' ');
      return parts.length === 1 ? parts[0].substring(0, 2).toUpperCase() : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    };

    const mappedClients: Client[] = (peopleRes.data || []).map(p => {
      const clientSales = sales.filter(s => s.person_id === p.id || s.client_id === p.id);
      const clientPayments = payments.filter(pay => pay.person_id === p.id);

      const totalSales = clientSales.reduce((acc, s) => acc + parseFloat(s.total_price.replace(',', '.') || '0'), 0);
      const totalPayments = clientPayments.reduce((acc, pay) => acc + parseFloat(pay.amount.replace(',', '.') || '0'), 0);
      const totalPaidSales = clientSales
        .filter(s => s.status === 'paid')
        .reduce((acc, s) => acc + parseFloat(s.total_price.replace(',', '.') || '0'), 0);

      const effectivePayments = Math.max(totalPayments, totalPaidSales);
      const debt = Math.max(0, totalSales - effectivePayments);

      const history: Purchase[] = [
        ...clientSales.map(s => ({
          id: s.id,
          date: new Date(s.date).toLocaleDateString('pt-BR'),
          items: s.products?.name || 'Produto',
          total: s.total_price,
          status: s.status as 'paid' | 'pending',
          type: 'sale' as const
        })),
        ...clientPayments.map(pay => ({
          id: pay.id,
          date: new Date(pay.date).toLocaleDateString('pt-BR'),
          items: 'Pagamento Recebido',
          total: pay.amount,
          status: 'paid' as const,
          type: 'payment' as const
        }))
      ].sort((a, b) => {
        const dateA = a.date.split('/').reverse().join('-');
        const dateB = b.date.split('/').reverse().join('-');
        return dateB.localeCompare(dateA);
      });

      return {
        id: p.id,
        name: p.name,
        phone: p.contact || '',
        img_url: p.img_url,
        initials: getInitials(p.name),
        debt: debt,
        last_purchase: clientSales.length > 0 ? new Date(clientSales[0].date).toLocaleDateString('pt-BR') : '-',
        history: history
      };
    });

    setClients(mappedClients);
    setLoading(false);

    if (location.state && (location.state as any).autoSelectId) {
      const autoId = (location.state as any).autoSelectId;
      const found = mappedClients.find(c => c.id === autoId);
      if (found) setSelectedClient(found);
    }
  };

  useEffect(() => {
    loadClients();
  }, [location.state]);

  useEffect(() => {
    if (!selectedClient) {
      setDeleteConfirmOpen(false);
      setIsEditMode(false);
    } else {
      setEditName(selectedClient.name);
      setEditPhone(selectedClient.phone);
    }
  }, [selectedClient]);

  // Sincroniza o cliente selecionado com a lista atualizada (ex: após pagamento)
  useEffect(() => {
    if (selectedClient) {
      const updated = clients.find(c => c.id === selectedClient.id);
      if (updated) setSelectedClient(updated);
    }
  }, [clients]);

  const sortedClients = useMemo(() => {
    let result = [...clients];
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter(c => c.name.toLowerCase().includes(lower) || c.phone.includes(lower));
    }
    result.sort((a, b) => {
      const aIsDebtor = a.debt >= 0.01;
      const bIsDebtor = b.debt >= 0.01;
      if (aIsDebtor && !bIsDebtor) return -1;
      if (!aIsDebtor && bIsDebtor) return 1;
      return 0;
    });
    return result;
  }, [searchTerm, clients]);

  const handleConfirmPayment = async () => {
    if (!selectedClient) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const value = parseFloat(paymentAmount.replace(',', '.'));
    if (isNaN(value) || value <= 0) return;

    const pendingSales = selectedClient.history.filter(h => h.status === 'pending' && h.type === 'sale').sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let remainingValue = value;
    for (const sale of pendingSales) {
      const saleVal = parseFloat(sale.total.replace(',', '.'));
      if (remainingValue >= saleVal - 0.01) {
        await supabase.from('sales').update({ status: 'paid' }).eq('id', sale.id).eq('user_id', user.id);
        remainingValue -= saleVal;
      } else {
        break;
      }
    }

    // Record the payment in the 'payments' table
    await supabase.from('payments').insert({
      person_id: selectedClient.id,
      amount: value.toFixed(2).replace(',', '.'),
      date: new Date().toISOString(),
      user_id: user.id
    });

    const todayStr = new Date().toLocaleDateString('pt-BR');
    setLastPaymentData({
      clientName: selectedClient.name,
      clientPhone: selectedClient.phone,
      amount: value.toFixed(2).replace('.', ','),
      remainingDebt: Math.max(0, selectedClient.debt - value).toFixed(2).replace('.', ','),
      date: todayStr
    });

    setPaymentModalOpen(false);
    setPaymentAmount('');
    setShareReceiptOpen(true);
    loadClients();
  };

  const generatePaymentReceiptPDF = () => {
    if (!lastPaymentData) return;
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
    doc.text("COMPROVANTE DE PAGAMENTO", 105, 45, { align: 'center' });

    doc.setFontSize(11);
    doc.text(`Data: ${lastPaymentData.date}`, 20, 60);
    doc.text(`Cliente: ${lastPaymentData.clientName}`, 20, 70);

    doc.setDrawColor(240, 240, 240);
    doc.line(20, 80, 190, 80);

    doc.setFontSize(14);
    doc.text("DETALHES DO PAGAMENTO", 20, 95);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.text("Valor Recebido:", 20, 110);
    doc.setFont("helvetica", "bold");
    doc.text(`R$ ${lastPaymentData.amount}`, 190, 110, { align: 'right' });

    doc.setFont("helvetica", "normal");
    doc.text("Saldo Restante:", 20, 120);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(190, 0, 0);
    doc.text(`R$ ${lastPaymentData.remainingDebt}`, 190, 120, { align: 'right' });

    doc.setDrawColor(240, 240, 240);
    doc.line(20, 135, 190, 135);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text("Este é um comprovante de recebimento de valores.", 105, 150, { align: 'center' });
    doc.text("Obrigado pelo pagamento!", 105, 158, { align: 'center' });

    doc.save(`Recibo_Pagamento_${lastPaymentData.clientName.replace(/\s/g, '_')}.pdf`);
  };

  const handleSendPaymentReceipt = () => {
    if (!lastPaymentData) return;

    // 1. Gera o PDF
    generatePaymentReceiptPDF();

    // 2. Abre WhatsApp
    const message = `Olá ${lastPaymentData.clientName}! 👋\n\nRecebi o seu pagamento no valor de *R$ ${lastPaymentData.amount}*.\n\nSeu saldo devedor atual é de *R$ ${lastPaymentData.remainingDebt}*.\n\nO comprovante em PDF já foi gerado e estou te enviando agora. 🤝✨`;

    const cleanPhone = lastPaymentData.clientPhone.replace(/\D/g, '');
    const finalPhone = cleanPhone.length <= 11 ? '55' + cleanPhone : cleanPhone;
    window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(message)}`, '_blank');

    setShareReceiptOpen(false);
  };

  const handleUpdateClient = async () => {
    if (!selectedClient || !editName.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('people')
      .update({ name: editName, contact: editPhone })
      .eq('id', selectedClient.id)
      .eq('user_id', user.id);

    if (!error) {
      setIsEditMode(false);
      loadClients();
    }
  };

  const executeDeleteClient = async () => {
    if (!selectedClient) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('people')
      .delete()
      .eq('id', selectedClient.id)
      .eq('user_id', user.id);

    if (!error) {
      setSelectedClient(null);
      loadClients();
    }
  };

  const handleWhatsAppContact = (phone: string) => {
    const cleanPhone = phone.replace(/\D/g, '');
    const finalPhone = cleanPhone.length <= 11 ? '55' + cleanPhone : cleanPhone;
    window.open(`https://wa.me/${finalPhone}`, '_blank');
  };

  return (
    <div className="bg-[#f6f8f6] dark:bg-background-dark min-h-screen pb-32 font-display text-slate-900">
      <header className="sticky top-0 z-20 w-full bg-white dark:bg-surface-dark shadow-sm px-4 h-16 flex items-center justify-between border-b border-gray-100 dark:border-gray-800">
        <button onClick={() => navigate('/dashboard')} className="flex size-10 items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-800">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="text-lg font-black tracking-tight uppercase">Clientes</h1>
        <div className="size-10"></div>
      </header>

      <div className="px-4 py-4 sticky top-16 z-10 bg-[#f6f8f6] dark:bg-background-dark">
        <div className="relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">
            <span className="material-symbols-outlined text-[20px]">search</span>
          </span>
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-[20px] border-none bg-white dark:bg-surface-dark py-4 pl-12 pr-4 text-sm font-bold shadow-sm focus:ring-2 focus:ring-primary/50"
            placeholder="Buscar cliente..."
          />
        </div>
      </div>

      <main className="flex flex-col gap-3 px-4">
        {loading ? (
          <div className="py-20 text-center opacity-40">Carregando clientes...</div>
        ) : sortedClients.map((c) => {
          const hasDebt = c.debt >= 0.01;
          return (
            <div key={c.id} onClick={() => setSelectedClient(c)} className={`bg-white dark:bg-surface-dark p-4 rounded-[24px] shadow-sm flex items-center justify-between border ${hasDebt ? 'border-l-4 border-l-red-500' : 'border-gray-50 dark:border-gray-800'} cursor-pointer active:scale-[0.98] transition-all`}>
              <div className="flex items-center gap-3">
                {c.img_url ? <img src={c.img_url} className="size-12 rounded-full object-cover" /> : <div className="size-12 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center font-black text-xs">{c.initials}</div>}
                <div>
                  <p className="text-sm font-black text-slate-800 dark:text-white leading-tight uppercase">{c.name}</p>
                  {hasDebt ? (
                    <p className="text-[11px] text-red-500 font-bold mt-1 uppercase tracking-tight">Deve R$ {c.debt.toFixed(2).replace('.', ',')}</p>
                  ) : (
                    <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase tracking-tight">Em dia</p>
                  )}
                </div>
              </div>
              <span className="material-symbols-outlined text-slate-200">chevron_right</span>
            </div>
          );
        })}
        {!loading && sortedClients.length === 0 && (
          <div className="py-20 text-center opacity-30">
            <span className="material-symbols-outlined text-6xl">group</span>
            <p className="font-bold mt-2">Nenhum cliente encontrado</p>
          </div>
        )}
      </main>

      <div className="fixed bottom-24 right-6 z-[45]">
        <button onClick={() => navigate('/clients/new')} className="size-14 rounded-full bg-primary text-[#052e11] shadow-lg shadow-primary/20 flex items-center justify-center hover:scale-110 active:scale-90 transition-all"><span className="material-symbols-outlined text-[32px] font-bold">add</span></button>
      </div>

      {selectedClient && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !isPaymentModalOpen && !isShareReceiptOpen && setSelectedClient(null)}></div>
          <div className="relative w-full max-w-md h-[92vh] bg-white dark:bg-surface-dark rounded-t-[40px] shadow-2xl flex flex-col transform transition-transform animate-in slide-in-from-bottom duration-300 text-slate-900 dark:text-white overflow-hidden">
            <div className="w-12 h-1.5 bg-slate-100 dark:bg-gray-800 rounded-full mx-auto mt-4 mb-2 shrink-0"></div>

            {isDeleteConfirmOpen ? (
              <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                <div className="size-24 bg-red-50 text-red-500 rounded-full flex items-center justify-center mb-6"><span className="material-symbols-outlined text-5xl filled">delete_forever</span></div>
                <h3 className="text-2xl font-black mb-2">Excluir Cliente?</h3>
                <p className="text-sm text-slate-500 font-bold mb-10 leading-relaxed px-4">Isso removerá tudo de <span className="text-slate-800 dark:text-white font-black">"{selectedClient.name}"</span>.</p>
                <div className="w-full space-y-3">
                  <button onClick={executeDeleteClient} className="w-full py-4 rounded-[24px] bg-red-500 text-white font-black shadow-lg shadow-red-200 active:scale-95 transition-all">Sim, Excluir</button>
                  <button onClick={() => setDeleteConfirmOpen(false)} className="w-full py-4 rounded-[24px] bg-slate-100 dark:bg-white/5 text-slate-400 font-black active:scale-95 transition-all">Cancelar</button>
                </div>
              </div>
            ) : isEditMode ? (
              <div className="p-8 space-y-6">
                <h3 className="text-2xl font-black">Editar Cadastro</h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nome Completo</label>
                    <input value={editName} onChange={e => setEditName(e.target.value)} className="w-full bg-slate-50 dark:bg-white/5 border-none h-14 rounded-2xl px-5 font-bold focus:ring-2 focus:ring-primary" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">WhatsApp</label>
                    <input value={editPhone} onChange={e => setEditPhone(e.target.value)} className="w-full bg-slate-50 dark:bg-white/5 border-none h-14 rounded-2xl px-5 font-bold focus:ring-2 focus:ring-primary" />
                  </div>
                </div>
                <div className="pt-4 space-y-3">
                  <button onClick={handleUpdateClient} className="w-full h-14 bg-primary text-[#052e11] font-black rounded-[20px] shadow-lg active:scale-95 transition-all">Salvar Alterações</button>
                  <button onClick={() => setIsEditMode(false)} className="w-full h-14 font-black text-slate-400 active:scale-95 transition-all">Voltar</button>
                </div>
              </div>
            ) : (
              <>
                <div className="px-6 pb-6 pt-4 shrink-0">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-4">
                      {selectedClient.img_url ? <img src={selectedClient.img_url} className="h-20 w-20 rounded-[28px] object-cover shadow-md" /> : <div className="flex h-20 w-20 items-center justify-center rounded-[28px] font-black text-3xl bg-purple-100 text-purple-600">{selectedClient.initials}</div>}
                      <div>
                        <h2 className="text-2xl font-black tracking-tight leading-tight uppercase">{selectedClient.name}</h2>
                        <p className="text-slate-400 text-sm flex items-center gap-2 mt-1 font-bold">
                          <span className="material-symbols-outlined text-[18px] text-slate-300">smartphone</span> {selectedClient.phone}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => handleWhatsAppContact(selectedClient.phone)} className="p-3 text-[#25D366] active:scale-90"><span className="material-symbols-outlined text-[30px] filled">chat</span></button>
                      <button onClick={() => setIsEditMode(true)} className="p-3 text-slate-200 active:scale-90"><span className="material-symbols-outlined text-[26px]">edit</span></button>
                      <button onClick={() => setDeleteConfirmOpen(true)} className="p-3 text-slate-100 active:scale-90"><span className="material-symbols-outlined text-[28px]">delete</span></button>
                    </div>
                  </div>

                  <div className="mt-8">
                    {selectedClient.debt >= 0.01 ? (
                      <div className="bg-[#fff1f1] border border-red-50 rounded-[32px] p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <p className="text-[#a14b4b] text-[10px] font-black uppercase tracking-widest mb-1">Dívida Total</p>
                            <p className="text-3xl font-black text-[#d33a3a]">R$ {selectedClient.debt.toFixed(2).replace('.', ',')}</p>
                          </div>
                          <button onClick={() => setPaymentModalOpen(true)} className="bg-[#d33a3a] text-white px-8 py-4 rounded-2xl text-sm font-black shadow-lg shadow-red-200 active:scale-95 transition-all">Cobrar</button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#f0fdf4] border border-green-50 rounded-[32px] p-8 flex flex-col items-center justify-center text-center">
                        <div className="bg-green-100 p-3 rounded-full text-green-600 mb-3"><span className="material-symbols-outlined filled text-4xl">check_circle</span></div>
                        <p className="text-green-800 font-black text-lg uppercase tracking-tighter">Saldo em dia!</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 bg-[#f8faf9] dark:bg-surface-dark/50 relative no-scrollbar">
                  <div className="absolute left-10 top-6 bottom-6 w-0.5 border-l-2 border-dashed border-slate-200 dark:border-gray-800"></div>
                  <div className="relative space-y-6">
                    <div className="flex items-center gap-2 mb-2 pl-4">
                      <span className="material-symbols-outlined text-slate-300 text-sm">history</span>
                      <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 tracking-wider">Histórico de Transações</h4>
                    </div>
                    {selectedClient.history.length > 0 ? selectedClient.history.map((item) => (
                      <div key={item.id} className="relative pl-12 group">
                        <div className={`absolute left-[-5px] top-4 h-3 w-3 rounded-full ${item.type === 'payment' ? 'bg-green-500' : (item.status === 'pending' ? 'bg-red-500' : 'bg-slate-300')} ring-4 ring-white dark:ring-surface-dark shadow-sm`}></div>
                        <div className="bg-white dark:bg-surface-dark p-5 rounded-[24px] shadow-sm border border-slate-100 dark:border-gray-800 relative">
                          <div className="flex justify-between items-start mb-3">
                            <span className="text-[11px] font-bold text-slate-300">{item.date}</span>
                            <span className={`text-[9px] font-black px-2.5 py-1 rounded-lg uppercase tracking-widest ${item.type === 'payment' ? 'bg-green-50 text-green-600' : (item.status === 'pending' ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-400')}`}>{item.type === 'payment' ? 'PAGO' : (item.status === 'pending' ? 'ABERTO' : 'PAGO')}</span>
                          </div>
                          <p className="text-sm font-black text-slate-800 dark:text-white mb-1 leading-tight line-clamp-2">{item.items}</p>
                          <div className="flex items-end justify-between">
                            <p className="text-2xl font-black">R$ {item.total}</p>
                          </div>
                        </div>
                      </div>
                    )) : <div className="py-20 text-center opacity-30"><p className="font-bold text-sm">Nenhuma venda registrada.</p></div>}
                  </div>
                </div>
                <div className="p-6 bg-white dark:bg-surface-dark border-t border-slate-50 dark:border-gray-800 shrink-0">
                  <button onClick={() => setSelectedClient(null)} className="w-full bg-[#f0f4f7] dark:bg-white/5 text-slate-900 dark:text-white font-black h-16 rounded-[24px] text-lg active:scale-95 transition-all">Fechar</button>
                </div>
              </>
            )}

            {isPaymentModalOpen && (
              <div className="absolute inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-6 rounded-t-[40px]">
                <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-[32px] p-8 shadow-2xl animate-in zoom-in-95">
                  <h3 className="text-xl font-black text-center mb-6">Registrar Pagamento</h3>
                  <div className="mb-8 text-center">
                    <p className="text-xs font-bold text-slate-400 mb-6 px-4 leading-relaxed uppercase">O pagamento será aplicado às vendas pendentes mais antigas.</p>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Valor pago agora</label>
                    <div className="relative">
                      <span className="absolute left-6 top-1/2 -translate-y-1/2 font-black text-2xl text-slate-400">R$</span>
                      <input type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} autoFocus className="w-full bg-slate-50 dark:bg-white/5 border-none rounded-2xl py-5 pl-16 pr-6 text-3xl font-black text-center focus:ring-2 focus:ring-primary" placeholder="0,00" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <button onClick={() => setPaymentModalOpen(false)} className="py-4 rounded-2xl font-black text-slate-400 bg-slate-50 dark:bg-white/5">Cancelar</button>
                    <button onClick={handleConfirmPayment} className="py-4 rounded-2xl font-black bg-primary text-[#052e11]">Confirmar</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {isShareReceiptOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-md p-6">
          <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-[32px] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="p-8 text-center">
              <div className="size-20 bg-green-50 dark:bg-green-900/20 text-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <span className="material-symbols-outlined text-4xl filled">share</span>
              </div>
              <h3 className="text-xl font-black mb-2">Enviar Comprovante?</h3>
              <p className="text-sm text-slate-500 font-bold mb-8 leading-relaxed">
                Pagamento registrado com sucesso!<br />Deseja enviar o recibo para <span className="text-slate-800 dark:text-white">{lastPaymentData?.clientName}</span>?
              </p>

              <div className="space-y-3">
                <button
                  onClick={handleSendPaymentReceipt}
                  className="w-full py-4 rounded-2xl bg-[#25d366] text-white font-black shadow-lg shadow-green-100 flex items-center justify-center gap-3 active:scale-95 transition-all"
                >
                  <span className="material-symbols-outlined filled">send</span>
                  Enviar Agora
                </button>
                <button
                  onClick={() => setShareReceiptOpen(false)}
                  className="w-full py-4 rounded-2xl bg-slate-50 dark:bg-white/5 text-slate-400 font-black active:scale-95 transition-all"
                >
                  Mais Tarde
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <BottomNav />
    </div>
  );
};

export const ClientFormScreen: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  const handleSave = async () => {
    if (!name.trim()) return alert("Nome obrigatório");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return alert("Sessão expirada.");

    const { error } = await supabase.from('people').insert([
      { name, contact: phone, type: 'client', user_id: user.id }
    ]);

    if (error) {
      console.error('Error saving client:', error);
      alert('Erro ao salvar cliente');
    } else {
      navigate(-1);
    }
  };

  return (
    <div className="bg-[#f6f8f6] dark:bg-background-dark min-h-screen flex flex-col font-display text-slate-900">
      <header className="flex items-center justify-between p-4 bg-white dark:bg-surface-dark border-b border-gray-100 dark:border-gray-800">
        <button onClick={() => navigate(-1)} className="flex size-10 items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"><span className="material-symbols-outlined">arrow_back</span></button>
        <h1 className="text-lg font-black tracking-tight uppercase">Novo Cliente</h1>
        <div className="size-10"></div>
      </header>
      <main className="p-5 space-y-6">
        <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nome Completo</label><input value={name} onChange={e => setName(e.target.value)} className="w-full h-14 rounded-2xl border-none bg-white dark:bg-surface-dark p-4 font-bold shadow-sm" placeholder="Ex: Maria Silva" /></div>
        <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">WhatsApp</label><input value={phone} onChange={e => setPhone(e.target.value)} className="w-full h-14 rounded-2xl border-none bg-white dark:bg-surface-dark p-4 font-bold shadow-sm" placeholder="(11) 99999-9999" /></div>
        <button onClick={handleSave} className="w-full h-16 bg-primary text-[#052e11] font-black rounded-[24px] shadow-lg shadow-primary/20 mt-4 active:scale-95 transition-all">Salvar Cadastro</button>
      </main>
    </div>
  );
};
