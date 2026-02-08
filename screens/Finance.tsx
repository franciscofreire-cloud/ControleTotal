
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomNav } from '../components/BottomNav';
import { supabase } from '../lib/supabase';

interface Sale {
  id: number;
  date: string;
  total_price: string;
  status: string;
  person_id?: number;
}

interface Payment {
  id: number;
  date: string;
  amount: string;
  person_id?: number;
}

interface Person {
  id: number;
  name: string;
  img_url?: string;
  debt?: number;
}

const FinanceScreen: React.FC = () => {
  const navigate = useNavigate();
  const [sales, setSales] = useState<Sale[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMonthMenuOpen, setIsMonthMenuOpen] = useState(false);

  const getCurrentMonthLabel = () => {
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const now = new Date();
    return `${months[now.getMonth()]} ${now.getFullYear()}`;
  };

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthLabel());

  const loadData = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const [salesRes, paymentsRes, peopleRes] = await Promise.all([
      supabase.from('sales').select('*').eq('user_id', user.id),
      supabase.from('payments').select('*').eq('user_id', user.id),
      supabase.from('people').select('*').eq('user_id', user.id)
    ]);

    setSales(salesRes.data || []);
    setPayments(paymentsRes.data || []);

    // Calculate debt per person (simulated from People.tsx logic)
    const peopleWithDebt = (peopleRes.data || []).map(p => {
      const pSales = (salesRes.data || []).filter(s => s.person_id === p.id);
      const pPayments = (paymentsRes.data || []).filter(pay => pay.person_id === p.id);

      const totalSales = pSales.reduce((acc, s) => acc + parseFloat(s.total_price.replace(',', '.') || '0'), 0);
      const totalPayments = pPayments.reduce((acc, pay) => acc + parseFloat(pay.amount.replace(',', '.') || '0'), 0);
      const totalPaidSales = pSales
        .filter(s => s.status === 'paid')
        .reduce((acc, s) => acc + parseFloat(s.total_price.replace(',', '.') || '0'), 0);

      const effectivePayments = Math.max(totalPayments, totalPaidSales);
      return {
        ...p,
        debt: Math.max(0, totalSales - effectivePayments)
      };
    });

    setPeople(peopleWithDebt);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const availableMonths = useMemo(() => {
    const monthsSet = new Set<string>();
    monthsSet.add(getCurrentMonthLabel());

    const addFromDate = (dateStr: string) => {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        monthsSet.add(`${months[d.getMonth()]} ${d.getFullYear()}`);
      }
    };

    sales.forEach(s => addFromDate(s.date));
    payments.forEach(p => addFromDate(p.date));

    return Array.from(monthsSet).sort((a, b) => b.localeCompare(a));
  }, [sales, payments]);

  const stats = useMemo(() => {
    let totalVendido = 0;
    let totalRecebido = 0;

    const [selM, selY] = selectedMonth.split(' ');
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const monthIdx = months.indexOf(selM);

    const isSameMonth = (dateStr: string) => {
      const d = new Date(dateStr);
      return d.getMonth() === monthIdx && d.getFullYear().toString() === selY;
    };

    sales.forEach(s => {
      if (isSameMonth(s.date)) {
        totalVendido += parseFloat(s.total_price.replace(',', '.') || '0');
      }
    });

    payments.forEach(p => {
      if (isSameMonth(p.date)) {
        totalRecebido += parseFloat(p.amount.replace(',', '.') || '0');
      }
    });

    const devedores = people
      .filter(p => (p.debt || 0) >= 0.01)
      .map(p => {
        // Logic to find "next installment" - simplified to show total debt for now
        return {
          ...p,
          formattedDueDate: 'A combinar', // Based on real debt management it could be more complex
          isOverdue: false,
          monthlyInstallment: p.debt || 0
        };
      });

    return { totalVendido, totalRecebido, devedores };
  }, [sales, payments, people, selectedMonth]);

  const handleClientClick = (clientId: number) => {
    navigate('/clients', { state: { autoSelectId: clientId } });
  };

  return (
    <div className="bg-[#f6f8f6] dark:bg-background-dark min-h-screen pb-24 text-slate-900 dark:text-white font-display">
      <header className="sticky top-0 z-50 bg-white/90 dark:bg-background-dark/90 backdrop-blur-md px-4 py-4 flex items-center justify-between border-b border-gray-100 dark:border-gray-800">
        <h1 className="text-xl font-black">Financeiro</h1>
        <div className="relative">
          <button onClick={() => setIsMonthMenuOpen(!isMonthMenuOpen)} className="flex items-center gap-2 bg-white dark:bg-surface-dark border border-gray-200 dark:border-gray-700 rounded-full px-4 py-2 shadow-sm">
            <span className="material-symbols-outlined text-primary text-sm filled">calendar_month</span>
            <span className="text-xs font-bold">{selectedMonth}</span>
            <span className="material-symbols-outlined text-gray-400 text-xs">expand_more</span>
          </button>
          {isMonthMenuOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-surface-dark rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 z-50 py-2">
              {availableMonths.map(m => (
                <button key={m} onClick={() => { setSelectedMonth(m); setIsMonthMenuOpen(false); }} className={`w-full text-left px-4 py-3 text-sm font-semibold ${selectedMonth === m ? 'text-primary' : ''}`}>{m}</button>
              ))}
            </div>
          )}
        </div>
      </header>

      {loading ? (
        <div className="py-20 text-center opacity-40">Carregando dados...</div>
      ) : (
        <main className="max-w-md mx-auto px-4 pt-6 space-y-8">
          <section className="grid grid-cols-2 gap-4">
            <div className="bg-white dark:bg-surface-dark p-6 rounded-[32px] shadow-sm border border-white flex flex-col gap-3">
              <div className="size-10 flex items-center justify-center bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-xl"><span className="material-symbols-outlined filled">shopping_bag</span></div>
              <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Vendido</p><p className="text-2xl font-black mt-1">R$ {stats.totalVendido.toFixed(2).replace('.', ',')}</p></div>
            </div>
            <div className="bg-[#eefcf2] dark:bg-green-900/10 p-6 rounded-[32px] shadow-sm border border-white flex flex-col gap-3">
              <div className="size-10 flex items-center justify-center bg-green-100 dark:bg-green-900/30 text-green-600 rounded-xl"><span className="material-symbols-outlined filled">payments</span></div>
              <div><p className="text-[10px] font-black text-green-800/60 uppercase tracking-widest">Total Recebido</p><p className="text-2xl font-black mt-1">R$ {stats.totalRecebido.toFixed(2).replace('.', ',')}</p></div>
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between mb-4 px-1">
              <h3 className="text-base font-black flex items-center gap-2">
                <span className="material-symbols-outlined text-primary filled">info</span>
                Contas em Aberto
              </h3>
              <button onClick={() => navigate('/clients')} className="text-xs font-black text-primary uppercase tracking-widest">Ver todas</button>
            </div>
            <div className="space-y-3">
              {stats.devedores.map(c => (
                <div
                  key={c.id}
                  onClick={() => handleClientClick(c.id)}
                  className="bg-white dark:bg-surface-dark rounded-[28px] p-5 flex items-center justify-between shadow-sm border border-slate-50 dark:border-gray-800 cursor-pointer active:scale-95 transition-all"
                >
                  <div className="flex items-center gap-4">
                    <div className="size-12 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center font-black text-xs shrink-0 overflow-hidden">
                      {c.img_url ? <img src={c.img_url} className="size-full object-cover" /> : <span>{c.name.substring(0, 2).toUpperCase()}</span>}
                    </div>
                    <div>
                      <p className="text-sm font-black leading-tight uppercase">{c.name}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">
                        DÍVIDA TOTAL: R$ {(c.debt || 0).toFixed(2).replace('.', ',')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-black">R$ {(c.monthlyInstallment || 0).toFixed(2).replace('.', ',')}</p>
                    <span className={`text-[9px] font-black px-2 py-1 rounded-lg uppercase tracking-widest ${c.isOverdue
                      ? 'bg-red-50 text-red-500'
                      : 'bg-orange-50 text-orange-500'
                      }`}>
                      {c.isOverdue ? 'Atrasado' : 'Em Aberto'}
                    </span>
                  </div>
                </div>
              ))}
              {stats.devedores.length === 0 && (
                <div className="py-20 text-center opacity-30">
                  <p className="font-bold">Nenhuma conta em aberto</p>
                </div>
              )}
            </div>
          </section>
        </main>
      )}

      <BottomNav />
    </div>
  );
};

export default FinanceScreen;
