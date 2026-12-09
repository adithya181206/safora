import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LangProvider } from './context/LangContext';
import { CallProvider } from './context/CallContext';
import ProtectedLayout from './components/ProtectedLayout';

// Pages (lazy loaded for performance)
import { lazy, Suspense } from 'react';

const LoginPage         = lazy(() => import('./pages/LoginPage'));
const RegisterPage      = lazy(() => import('./pages/RegisterPage'));
const HomePage          = lazy(() => import('./pages/HomePage'));
const MessageScanPage   = lazy(() => import('./pages/MessageScanPage'));
const UrlScanPage       = lazy(() => import('./pages/UrlScanPage'));
const HistoryPage       = lazy(() => import('./pages/HistoryPage'));
const TrustedContacts   = lazy(() => import('./pages/TrustedContactsPage'));
const EmergencyPage     = lazy(() => import('./pages/EmergencyPage'));
const LearnPage         = lazy(() => import('./pages/LearnPage'));
const LessonPage        = lazy(() => import('./pages/LessonPage'));
const SimulatePage      = lazy(() => import('./pages/SimulatePage'));
const HelplinesPage     = lazy(() => import('./pages/HelplinesPage'));
const SettingsPage      = lazy(() => import('./pages/SettingsPage'));
const AdminPage         = lazy(() => import('./pages/AdminPage'));
const CallShieldPage    = lazy(() => import('./pages/CallShieldPage'));

function LoadingFallback() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60dvh' }}>
      <div className="spinner" role="status" aria-label="Loading page" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LangProvider>
          <CallProvider>
            <Suspense fallback={<LoadingFallback />}>
              <Routes>
                {/* Public */}
                <Route path="/login"    element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Protected */}
                <Route element={<ProtectedLayout />}>
                  <Route path="/"                   element={<HomePage />} />
                  <Route path="/check/message"      element={<MessageScanPage />} />
                  <Route path="/check/link"         element={<UrlScanPage />} />
                  <Route path="/check/call"         element={<CallShieldPage />} />
                  <Route path="/history"            element={<HistoryPage />} />
                  <Route path="/trusted-contacts"   element={<TrustedContacts />} />
                  <Route path="/emergency"          element={<EmergencyPage />} />
                  <Route path="/learn"              element={<LearnPage />} />
                  <Route path="/learn/:id"          element={<LessonPage />} />
                  <Route path="/simulate"           element={<SimulatePage />} />
                  <Route path="/helplines"          element={<HelplinesPage />} />
                  <Route path="/settings"           element={<SettingsPage />} />
                  <Route path="/admin"              element={<AdminPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </CallProvider>
        </LangProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
