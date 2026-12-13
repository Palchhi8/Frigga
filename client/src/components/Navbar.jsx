import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <nav>
      <Link to="/">Uptime Monitor</Link>
      <span>{user.name}</span>
      <button onClick={logout}>Logout</button>
    </nav>
  );
}
