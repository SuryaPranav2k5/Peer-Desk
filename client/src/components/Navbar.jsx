import { Link } from 'react-router-dom';
import { BookOpen, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <Link to="/" className="brand" style={{ textDecoration: 'none' }}>
        <BookOpen size={20} color="#2563eb" />
        <span>PeerDesk</span>
      </Link>

      {user && (
        <div className="nav-right">
          <span className="muted">
            Signed in as <strong>{user.name}</strong>
          </span>
          <button type="button" className="btn btn-secondary" onClick={logout}>
            <LogOut size={15} />
            Logout
          </button>
        </div>
      )}
    </header>
  );
}
