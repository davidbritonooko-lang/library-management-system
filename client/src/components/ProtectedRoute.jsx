import { Navigate, useLocation } from 'react-router-dom';

export default function ProtectedRoute({ children }) {
  const location = useLocation();
  let token = null;
  try {
    token = localStorage.getItem('auth_token');
  } catch {
    token = null;
  }
  return token ? children : <Navigate to="/login" replace state={{ from: location }} />;
}
