import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { NotificationProvider } from './context/NotificationContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { OverviewPage } from './pages/OverviewPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { CompanyDetailPage } from './pages/CompanyDetailPage';
import { ContactsPage } from './pages/ContactsPage';
import { LeadsPage } from './pages/LeadsPage';
import { LeadDetailPage } from './pages/LeadDetailPage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CampaignDetailPage } from './pages/CampaignDetailPage';
import { TasksPage } from './pages/TasksPage';
import { TeamsPage } from './pages/TeamsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminUsersPage } from './pages/AdminUsersPage';

const ROUTE_TITLES = [
  { match: /^\/login$/, title: 'Sign in — MarketPulse' },
  { match: /^\/register$/, title: 'Request access — MarketPulse' },
  { match: /^\/companies\/[^/]+$/, title: 'Company Account — MarketPulse' },
  { match: /^\/companies$/, title: 'Companies — MarketPulse' },
  { match: /^\/contacts$/, title: 'Contacts — MarketPulse' },
  { match: /^\/leads\/[^/]+$/, title: 'Lead Detail — MarketPulse' },
  { match: /^\/leads$/, title: 'Leads Pipeline — MarketPulse' },
  { match: /^\/tasks$/, title: 'Tasks — MarketPulse' },
  { match: /^\/campaigns\/[^/]+$/, title: 'Campaign Attribution — MarketPulse' },
  { match: /^\/campaigns$/, title: 'Campaigns — MarketPulse' },
  { match: /^\/activities$/, title: 'Activity Feed — MarketPulse' },
  { match: /^\/teams$/, title: 'Sales Teams — MarketPulse' },
  { match: /^\/admin\/users$/, title: 'User Management — MarketPulse' },
  { match: /^\/profile$/, title: 'Profile & Security — MarketPulse' },
  { match: /^\/$/, title: 'Overview — MarketPulse' },
];

function RouteTitleSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    const matched = ROUTE_TITLES.find((item) => item.match.test(pathname));
    document.title = matched ? matched.title : 'MarketPulse — B2B Revenue Intelligence';
  }, [pathname]);
  return null;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <RouteTitleSync />
        <AuthProvider>
          <ToastProvider>
            <NotificationProvider>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/" element={<OverviewPage />} />
                  <Route path="/companies" element={<CompaniesPage />} />
                  <Route path="/companies/:id" element={<CompanyDetailPage />} />
                  <Route path="/contacts" element={<ContactsPage />} />
                  <Route path="/leads" element={<LeadsPage />} />
                  <Route path="/leads/:id" element={<LeadDetailPage />} />
                  <Route path="/activities" element={<ActivitiesPage />} />
                  <Route path="/campaigns" element={<CampaignsPage />} />
                  <Route path="/campaigns/:id" element={<CampaignDetailPage />} />
                  <Route path="/tasks" element={<TasksPage />} />
                  <Route
                    path="/teams"
                    element={
                      <ProtectedRoute allowedRoles={['Admin', 'Sales Manager']}>
                        <TeamsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route
                    path="/admin/users"
                    element={
                      <ProtectedRoute allowedRoles={['Admin']}>
                        <AdminUsersPage />
                      </ProtectedRoute>
                    }
                  />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </NotificationProvider>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
