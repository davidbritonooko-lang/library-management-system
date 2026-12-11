import { Navigate, useLocation } from 'react-router-dom';
import { readAuthSession } from '../services/authSession.js';

export default function ProtectedRoute({ children }) {
  const location = useLocation();
  const { authenticated } = readAuthSession();
  return authenticated ? children : <Navigate to="/login" replace state={{ from: location }} />;
}
