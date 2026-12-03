import { Navigate, useLocation } from 'react-router-dom';
import LogoLoader from './LogoLoader.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, adminOnly = false }) {
  const { user, bootstrapping } = useAuth();
  const loc = useLocation();

  // Wait until token verification is complete before deciding to redirect
  if (bootstrapping) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LogoLoader size={72} text="" label="Restoring your session" />
      </div>
    );
  }

  if (!user) {
    const returnTo = `${loc.pathname}${loc.search}${loc.hash}`;
    return <Navigate to="/login" state={{ from: returnTo }} replace />;
  }
  if (adminOnly && user.role !== 'admin') return <Navigate to="/student/dashboard" replace />;
  return children;
}
