import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/features/auth/components/ProtectedRoute';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { ProductsPage } from '@/features/products/pages/ProductsPage';
import { DashboardPage } from '@/features/reports/pages/DashboardPage';
import { SettingsPage } from '@/features/settings/pages/SettingsPage';
import { StockEntriesListPage } from '@/features/stock/pages/StockEntriesListPage';
import { StockEntryPage } from '@/features/stock/pages/StockEntryPage';
import { StockExitsHistoryPage } from '@/features/stock/pages/StockExitsHistoryPage';
import { StockExitPage } from '@/features/stock/pages/StockExitPage';

const ReportsPage = lazy(() =>
  import('@/features/reports/pages/ReportsPage').then((mod) => ({ default: mod.ReportsPage })),
);

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
        <Route path="/redefinir-senha" element={<ResetPasswordPage />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/produtos"
          element={
            <ProtectedRoute>
              <ProductsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/entrada"
          element={
            <ProtectedRoute>
              <StockEntryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/entradas"
          element={
            <ProtectedRoute>
              <StockEntriesListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/baixa"
          element={
            <ProtectedRoute>
              <StockExitPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/baixas"
          element={
            <ProtectedRoute>
              <StockExitsHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/relatorios"
          element={
            <ProtectedRoute>
              <Suspense
                fallback={
                  <div className="py-12 text-center text-sm text-muted-foreground">
                    Carregando relatórios...
                  </div>
                }
              >
                <ReportsPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/configuracoes"
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
