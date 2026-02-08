
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

interface Product {
   id: number;
   name: string;
   cost_price: string;
   price: string;
}

interface Sale {
   id: number;
   date: string;
   qty: number;
   total_price: string;
   products?: Product;
   status?: string;
}

interface Payment {
   id: number;
   amount: string;
   date: string;
}

export const EarningsScreen: React.FC = () => {
   const navigate = useNavigate();
   const [sales, setSales] = useState<Sale[]>([]);
   const [payments, setPayments] = useState<Payment[]>([]);
   const [loading, setLoading] = useState(true);

   // Estado para o menu de meses
   const [isMonthMenuOpen, setIsMonthMenuOpen] = useState(false);

   const getCurrentMonthLabel = () => {
      const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const now = new Date();
      return `${months[now.getMonth()]} ${now.getFullYear()}`;
   };

   const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthLabel());

   useEffect(() => {
      const loadData = async () => {
         setLoading(true);
         const { data: { user } } = await supabase.auth.getUser();
         if (!user) return;

         const [salesRes, paymentsRes] = await Promise.all([
            supabase.from('sales').select('*, products(*)').eq('user_id', user.id),
            supabase.from('payments').select('*').eq('user_id', user.id)
         ]);

         setSales(salesRes.data || []);
         setPayments(paymentsRes.data || []);
         setLoading(false);
      };
      loadData();
   }, []);

   // Calcula os meses disponíveis com base no histórico
   const availableOptions = useMemo(() => {
      const monthsSet = new Set<string>();
      monthsSet.add(getCurrentMonthLabel());

      sales.forEach(s => {
         const date = new Date(s.date);
         const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
         monthsSet.add(`${months[date.getMonth()]} ${date.getFullYear()}`);
      });

      return ['Visão Geral', ...Array.from(monthsSet)];
   }, [sales]);

   const stats = useMemo(() => {
      let totalRevenue = 0;
      let totalCost = 0;

      const parseVal = (str: string) => parseFloat(str?.replace(',', '.') || '0');

      sales.forEach(sale => {
         const date = new Date(sale.date);
         const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
         const saleLabel = `${months[date.getMonth()]} ${date.getFullYear()}`;

         if (selectedMonth !== 'Visão Geral' && saleLabel !== selectedMonth) return;

         // 1. Receita
         const saleRevenue = parseVal(sale.total_price);
         totalRevenue += saleRevenue;

         // 2. Custo
         if (sale.products) {
            const unitCost = parseVal(sale.products.cost_price);
            totalCost += unitCost * sale.qty;
         }
      });

      // Cálculo da dívida total (Valor a Receber) - Global, independente do filtro de mês conforme pedido
      // Usando a mesma heurística do Financeiro: Total Vendas - Máx(Pagamentos, Somas das Vendas já pagas)
      const allSalesTotal = sales.reduce((acc, s) => acc + parseVal(s.total_price), 0);
      const allPaymentsTotal = payments.reduce((acc, p) => acc + parseVal(p.amount), 0);
      const paidSalesSum = sales
         .filter(s => (s as any).status === 'paid')
         .reduce((acc, s) => acc + parseVal(s.total_price), 0);

      const effectivePayments = Math.max(allPaymentsTotal, paidSalesSum);
      const globalPending = Math.max(0, allSalesTotal - effectivePayments);

      const profit = totalRevenue - totalCost;
      const margin = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

      return { totalRevenue, totalCost, profit, margin, globalPending };
   }, [sales, payments, selectedMonth]);

   return (
      <div className="bg-[#f8faf9] dark:bg-background-dark min-h-screen font-display text-slate-900 dark:text-white flex flex-col">
         {/* Header */}
         <header className="sticky top-0 z-50 bg-white dark:bg-surface-dark shadow-sm px-4 h-16 flex items-center justify-between shrink-0">
            <button onClick={() => navigate('/dashboard')} className="p-2 text-slate-400 active:scale-90 transition-transform">
               <span className="material-symbols-outlined text-[28px]">arrow_back</span>
            </button>
            <h1 className="text-lg font-black tracking-tight">Meus Ganhos</h1>
            <div className="size-10"></div>
         </header>

         <main className="flex-1 overflow-y-auto p-6 space-y-6">

            {/* Seletor de Mês */}
            <div className="flex justify-center relative z-20">
               <button
                  onClick={() => setIsMonthMenuOpen(!isMonthMenuOpen)}
                  className="flex items-center gap-3 bg-white dark:bg-surface-dark border border-slate-200 dark:border-gray-700 rounded-full px-6 py-3 shadow-sm active:scale-95 transition-all"
               >
                  <span className="material-symbols-outlined text-primary text-xl filled">calendar_month</span>
                  <span className="text-sm font-black text-slate-700 dark:text-white uppercase tracking-wider min-w-[100px] text-center">{selectedMonth}</span>
                  <span className={`material-symbols-outlined text-slate-400 text-sm transition-transform ${isMonthMenuOpen ? 'rotate-180' : ''}`}>expand_more</span>
               </button>

               {isMonthMenuOpen && (
                  <div className="absolute top-full mt-2 w-56 bg-white dark:bg-surface-dark rounded-2xl shadow-xl border border-slate-100 dark:border-gray-700 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                     <div className="max-h-60 overflow-y-auto no-scrollbar py-2">
                        {availableOptions.map((option) => (
                           <button
                              key={option}
                              onClick={() => { setSelectedMonth(option); setIsMonthMenuOpen(false); }}
                              className={`w-full text-left px-5 py-3 text-sm font-bold flex items-center justify-between hover:bg-slate-50 dark:hover:bg-white/5 transition-colors ${selectedMonth === option ? 'text-primary' : 'text-slate-600 dark:text-slate-300'}`}
                           >
                              {option}
                              {selectedMonth === option && <span className="material-symbols-outlined text-sm filled">check</span>}
                           </button>
                        ))}
                     </div>
                  </div>
               )}
            </div>

            {loading ? (
               <div className="py-20 text-center opacity-40">Carregando dados...</div>
            ) : (
               <>
                  {/* Lucro Principal */}
                  <div className="bg-gradient-to-br from-[#13ec5b] to-[#0eb344] rounded-[32px] p-8 shadow-xl shadow-green-200 dark:shadow-none text-[#052e11] relative overflow-hidden transition-all duration-500">
                     <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
                     <p className="text-sm font-black uppercase tracking-widest opacity-80 mb-1">Lucro Líquido Estimado</p>
                     <h2 className="text-4xl font-black mb-4">R$ {stats.profit.toFixed(2).replace('.', ',')}</h2>

                     <div className="flex items-center gap-2 bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-lg w-fit">
                        <span className="material-symbols-outlined text-sm font-black">trending_up</span>
                        <span className="text-xs font-black">Margem de {stats.margin.toFixed(0)}%</span>
                     </div>
                  </div>

                  {/* Detalhes Cards (Grid) */}
                  <div className="grid grid-cols-2 gap-4">
                     <div className="bg-white dark:bg-surface-dark p-6 rounded-[28px] shadow-sm border border-slate-50 dark:border-gray-800">
                        <div className="size-10 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-500 flex items-center justify-center mb-3">
                           <span className="material-symbols-outlined filled">attach_money</span>
                        </div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Receita Bruta</p>
                        <p className="text-xl font-black text-slate-800 dark:text-white mt-1">R$ {stats.totalRevenue.toFixed(2).replace('.', ',')}</p>
                     </div>

                     <div className="bg-white dark:bg-surface-dark p-6 rounded-[28px] shadow-sm border border-slate-50 dark:border-gray-800">
                        <div className="size-10 rounded-full bg-purple-50 dark:bg-purple-900/20 text-purple-500 flex items-center justify-center mb-3">
                           <span className="material-symbols-outlined filled">shopping_cart</span>
                        </div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Custo Produtos</p>
                        <p className="text-xl font-black text-slate-800 dark:text-white mt-1">R$ {stats.totalCost.toFixed(2).replace('.', ',')}</p>
                     </div>

                     <div className="col-span-2 bg-orange-50 dark:bg-orange-900/10 p-6 rounded-[28px] shadow-sm border border-orange-100 dark:border-orange-900/20 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                           <div className="size-12 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-600 flex items-center justify-center">
                              <span className="material-symbols-outlined filled text-2xl">pending_actions</span>
                           </div>
                           <div>
                              <p className="text-[10px] font-black text-orange-800/60 dark:text-orange-400 uppercase tracking-widest">Valor a Receber (Dívidas)</p>
                              <p className="text-2xl font-black text-orange-600 dark:text-orange-500 mt-1">R$ {stats.globalPending.toFixed(2).replace('.', ',')}</p>
                           </div>
                        </div>
                        <button
                           onClick={() => navigate('/finance')}
                           className="size-10 rounded-full bg-white dark:bg-white/5 flex items-center justify-center text-orange-600 shadow-sm active:scale-90 transition-transform"
                        >
                           <span className="material-symbols-outlined">chevron_right</span>
                        </button>
                     </div>
                  </div>

                  {/* Explanation */}
                  <div className="bg-slate-100 dark:bg-white/5 p-4 rounded-2xl flex gap-3 items-start">
                     <span className="material-symbols-outlined text-slate-400 mt-0.5">info</span>
                     <p className="text-xs text-slate-500 dark:text-slate-300 leading-relaxed">
                        <strong>Entenda os valores:</strong><br />
                        O "Lucro" considera todas as vendas realizadas no período selecionado. Atualmente sincronizado com o banco de dados.
                     </p>
                  </div>
               </>
            )}

         </main>

         {isMonthMenuOpen && <div className="fixed inset-0 z-10" onClick={() => setIsMonthMenuOpen(false)}></div>}
      </div>
   );
};
