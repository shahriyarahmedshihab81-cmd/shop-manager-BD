/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './contexts/ToastContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { StoreDataProvider } from './contexts/StoreDataContext';

// Public Pages
import { LandingPage } from './pages/public/LandingPage';
import {
  FeaturesPage,
  PricingPage,
  PluginsPage,
  AboutPage,
  ContactPage,
  FaqPage,
  PrivacyPage,
  TermsPage,
} from './pages/public/PublicSubPages';
import { LoginPage, RegisterPage, StoreOnboardingModal } from './pages/public/AuthPages';
import { PublicStorefrontPage } from './pages/shop/PublicStorefrontPage';

// Dashboard Layout & Pages
import { DashboardLayout } from './components/DashboardLayout';
import { OverviewPage } from './pages/dashboard/OverviewPage';
import { OrdersPage } from './pages/dashboard/OrdersPage';
import { NewOrderPage } from './pages/dashboard/NewOrderPage';
import { ConfirmationDeskPage } from './pages/dashboard/ConfirmationDeskPage';
import { DeliveryCourierPage } from './pages/dashboard/DeliveryCourierPage';
import { ProductsInventoryPage } from './pages/dashboard/ProductsInventoryPage';
import { CustomersPage } from './pages/dashboard/CustomersPage';
import { AccountingPage } from './pages/dashboard/AccountingPage';
import { PosPage } from './pages/dashboard/PosPage';
import { InboxPage } from './pages/dashboard/InboxPage';
import { OnlineShopPage, MarketingPage } from './pages/dashboard/MarketingShopPage';
import { TeamPage, ReportsPage } from './pages/dashboard/TeamReportsPage';
import {
  DeveloperPage,
  SettingsPage,
  SubscriptionPage,
  SupportPage,
} from './pages/dashboard/SystemSettingsPage';
import {
  TeamWorkPage,
  AutoCallPage,
  CallLogPage,
  CallReportPage,
  OrderProtectionPage,
  FraudReportPage,
} from './pages/dashboard/OrderOpsPages';
import {
  CreditsPage,
  ActivityLogPage,
  InvoicesPage,
  DepositPage,
  WalletTransactionsPage,
} from './pages/dashboard/BillingActivityPages';

// Super Admin
import { SuperAdminPage } from './pages/admin/SuperAdminPage';

const ProtectedDashboardRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady, loadingStore, needsStoreOnboarding, logout } = useAuth();

  if (!authReady || loadingStore) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center text-sm text-slate-500">
        ড্যাশবোর্ড প্রস্তুত হচ্ছে...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
        <div className="bg-white border border-[#E5E7EB] rounded-xl max-w-md w-full p-6 text-center space-y-3">
          <h2 className="text-lg font-bold text-[#172033]">ইমেইল ভেরিফিকেশন প্রয়োজন</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            নিরাপত্তার জন্য আপনার ইমেইল ({user.email}) ভেরিফাই করুন। আপনার ইনবক্স বা স্প্যাম ফোল্ডার চেক করে লিংকে ক্লিক করুন অথবা Google দিয়ে সাইন-ইন করুন।
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg"
            >
              ভেরিফাই হয়েছে, রিফ্রেশ করুন
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 border border-[#E5E7EB] text-xs font-semibold rounded-lg"
            >
              লগআউট
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (needsStoreOnboarding) {
    return <StoreOnboardingModal />;
  }

  return <>{children}</>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <StoreDataProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/features" element={<FeaturesPage />} />
                <Route path="/pricing" element={<PricingPage />} />
                <Route path="/plugins" element={<PluginsPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/faq" element={<FaqPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Public Merchant Storefront */}
                <Route path="/shop/:slug" element={<PublicStorefrontPage />} />

                {/* Merchant Protected Dashboard */}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedDashboardRoute>
                      <DashboardLayout />
                    </ProtectedDashboardRoute>
                  }
                >
                  <Route index element={<OverviewPage />} />
                  <Route path="orders" element={<OrdersPage />} />
                  <Route path="orders/new" element={<NewOrderPage />} />
                  <Route path="orders/team-work" element={<TeamWorkPage />} />
                  <Route path="orders/auto-call" element={<AutoCallPage />} />
                  <Route path="orders/call-log" element={<CallLogPage />} />
                  <Route path="orders/call-report" element={<CallReportPage />} />
                  <Route path="orders/protection" element={<OrderProtectionPage />} />
                  <Route path="orders/fraud-report" element={<FraudReportPage />} />
                  <Route path="confirmation-desk" element={<ConfirmationDeskPage />} />
                  <Route path="inbox" element={<InboxPage />} />
                  <Route path="delivery" element={<DeliveryCourierPage key="delivery" initialSection="delivery" />} />
                  <Route path="returns" element={<DeliveryCourierPage key="returns" initialSection="returns" />} />
                  <Route path="courier-accounts" element={<DeliveryCourierPage key="accounts" initialSection="accounts" />} />
                  <Route path="products" element={<ProductsInventoryPage />} />
                  <Route path="customers" element={<CustomersPage />} />
                  <Route path="accounting" element={<AccountingPage />} />
                  <Route path="pos" element={<PosPage />} />
                  <Route path="online-shop" element={<OnlineShopPage />} />
                  <Route path="marketing" element={<MarketingPage />} />
                  <Route path="credits" element={<CreditsPage />} />
                  <Route path="team" element={<TeamPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="activity-log" element={<ActivityLogPage />} />
                  <Route path="invoices" element={<InvoicesPage />} />
                  <Route path="deposit" element={<DepositPage />} />
                  <Route path="wallet-transactions" element={<WalletTransactionsPage />} />
                  <Route path="developer" element={<DeveloperPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="subscription" element={<SubscriptionPage />} />
                  <Route path="support" element={<SupportPage />} />
                </Route>

                {/* Super Admin Console */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedDashboardRoute>
                      <SuperAdminPage />
                    </ProtectedDashboardRoute>
                  }
                />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </StoreDataProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
