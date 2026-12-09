import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import NavBar from './NavBar';
import EmergencyFAB from './EmergencyFAB';
import LiveCallSideDrawer from './LiveCallSideDrawer';
import AndroidInCallInterface from './AndroidInCallInterface';

export default function ProtectedLayout() {
  const { isAuthenticated, isLoading } = useAuth();
  const { isCallOpen, activeScenario, endCall } = useCall();

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100dvh' }}>
        <div className="spinner" role="status" aria-label="Loading" />
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <>
      <NavBar />
      <main>
        <Outlet />
      </main>
      <LiveCallSideDrawer />
      <AndroidInCallInterface
        isOpen={isCallOpen}
        onClose={endCall}
        scenario={activeScenario}
      />
      <EmergencyFAB />
    </>
  );
}
