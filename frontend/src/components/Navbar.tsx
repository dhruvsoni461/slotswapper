import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="navbar">
      <h1>SlotSwapper</h1>
      <nav>
        <Link to="/dashboard" className={location.pathname === '/dashboard' ? 'active' : ''}>
          Dashboard
        </Link>
        <Link to="/marketplace" className={location.pathname === '/marketplace' ? 'active' : ''}>
          Marketplace
        </Link>
        <Link to="/requests" className={location.pathname === '/requests' ? 'active' : ''}>
          Requests
        </Link>
      </nav>
      <div className="user-info">
        <span>Hello, {user?.name}</span>
        <button onClick={handleLogout}>Logout</button>
      </div>
    </div>
  );
}

export default Navbar;

