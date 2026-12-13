import { Link } from 'react-router-dom';

export default function MonitorCard({ monitor, responseTimeMs, onDelete, onToggleActive, busy }) {
  const badgeClass =
    monitor.status === 'up'
      ? 'badge-up'
      : monitor.status === 'down'
        ? 'badge-down'
        : 'badge-unknown';

  const lastChecked = monitor.lastCheckedAt
    ? new Date(monitor.lastCheckedAt).toLocaleString()
    : 'Never';

  return (
    <div>
      <h3>
        <Link to={`/monitors/${monitor._id}`}>{monitor.name}</Link>
      </h3>
      <p>{monitor.url}</p>
      <p>
        Status: <span className={badgeClass}>{monitor.status}</span>
      </p>
      <p>
        Last response time:{' '}
        {responseTimeMs === null || responseTimeMs === undefined
          ? 'No data'
          : `${responseTimeMs} ms`}
      </p>
      <p>Last checked: {lastChecked}</p>
      <button onClick={() => onToggleActive(monitor)} disabled={busy}>
        {monitor.isActive ? 'Pause' : 'Resume'}
      </button>{' '}
      <button onClick={() => onDelete(monitor)} disabled={busy}>
        Delete
      </button>
    </div>
  );
}
