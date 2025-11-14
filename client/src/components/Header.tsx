import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Header() {
  const location = useLocation();
  const { user, logout } = useAuth();

  return (
    <div className="header">
      <div className="container">
        <div className="nav">
          <h2>Budget Alert Bot</h2>
          <Link to="/dashboard" className={location.pathname === '/dashboard' ? 'active' : ''}>
            Dashboard
          </Link>
          <Link to="/budgets" className={location.pathname === '/budgets' ? 'active' : ''}>
            Budgets
          </Link>
          <Link to="/settings" className={location.pathname === '/settings' ? 'active' : ''}>
            Settings
          </Link>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '16px', alignItems: 'center' }}>
            <span>{user?.email}</span>
            <button onClick={logout} className="button button-secondary">
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
