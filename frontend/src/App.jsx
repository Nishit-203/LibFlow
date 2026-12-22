import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Landing from './Landing.jsx';
import AuthPage from './AuthPage.jsx';
import Member from './Member.jsx';
import Admin from './Admin.jsx';

function Guard({ role, children }) {
  const { user, ready } = useAuth();
  if (!ready) return <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', color: '#6E808C' }}>Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/app'} replace />;
  return children;
}
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/app" element={<Guard role="member"><Member /></Guard>} />
      <Route path="/admin" element={<Guard role="admin"><Admin /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
