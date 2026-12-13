import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="not-found-page">
      <h1>Page not found</h1>
      <p className="muted-text">The page you requested does not exist.</p>
      <Link to="/">Back to dashboard</Link>
    </div>
  );
}
