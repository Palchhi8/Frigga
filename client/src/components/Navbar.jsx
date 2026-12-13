import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <nav className="navbar">
      <Link className="navbar-brand" to="/">
        Uptime Monitor
      </Link>
      <div className="navbar-right">
        <span className="navbar-user">{user.name}</span>
        <button className="btn-text" type="button" onClick={logout}>
          Log out
        </button>
      </div>
    </nav>
  );
}
