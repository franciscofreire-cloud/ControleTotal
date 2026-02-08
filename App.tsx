import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import LoginScreen from './Auth';
import SignUpScreen from './screens/SignUp';
import DashboardScreen from './screens/Dashboard';
import { StockListScreen, ProductFormScreen } from './screens/Inventory';
import { ClientListScreen, ClientFormScreen } from './screens/People';
import { NewSaleScreen, SalesHistoryScreen, SaleDetailScreen } from './screens/Sales';
import FinanceScreen from './screens/Finance';
import { EarningsScreen } from './screens/Earnings';
import { CatalogScreen } from './Catalog';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) return null; // Or a loading spinner

  if (!session) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

const App: React.FC = () => {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<LoginScreen />} />
        <Route path="/signup" element={<SignUpScreen />} />

        {/* Protected Routes */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardScreen /></ProtectedRoute>} />

        {/* Inventory */}
        <Route path="/inventory" element={<ProtectedRoute><StockListScreen /></ProtectedRoute>} />
        <Route path="/inventory/new" element={<ProtectedRoute><ProductFormScreen /></ProtectedRoute>} />
        <Route path="/inventory/edit/:id" element={<ProtectedRoute><ProductFormScreen /></ProtectedRoute>} />

        {/* Clients */}
        <Route path="/clients" element={<ProtectedRoute><ClientListScreen /></ProtectedRoute>} />
        <Route path="/clients/new" element={<ProtectedRoute><ClientFormScreen /></ProtectedRoute>} />

        {/* Sales */}
        <Route path="/sales" element={<ProtectedRoute><SalesHistoryScreen /></ProtectedRoute>} />
        <Route path="/sales/new" element={<ProtectedRoute><NewSaleScreen /></ProtectedRoute>} />
        <Route path="/sales/details/:id" element={<ProtectedRoute><SaleDetailScreen /></ProtectedRoute>} />

        {/* Finance & Earnings */}
        <Route path="/finance" element={<ProtectedRoute><FinanceScreen /></ProtectedRoute>} />
        <Route path="/earnings" element={<ProtectedRoute><EarningsScreen /></ProtectedRoute>} />

        {/* Catalog (Public) */}
        <Route path="/catalog" element={<CatalogScreen />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
};

export default App;
