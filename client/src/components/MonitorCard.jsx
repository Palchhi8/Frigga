import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';

function formatRelativeTime(dateStr, nowMs) {
  if (!dateStr) return 'Never';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(dateStr).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function buildSparklinePoints(checks) {
  const recent = [...checks]
    .slice(0, 20)
    .reverse()
    .map((c) => c.responseTimeMs)
    .filter((ms) => typeof ms === 'number');

  if (recent.length < 2) return null;

  const min = Math.min(...recent);
  const max = Math.max(...recent);
  const span = max - min || 1;
  const width = 84;
  const height = 18;

  return recent
    .map((ms, idx) => {
      const x = 2 + (idx / (recent.length - 1)) * width;
      const y = 3 + height - ((ms - min) / span) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export default function MonitorCard({
  monitor,
  checks = [],
  responseTimeMs,
  nowMs,
  onDelete,
  onToggleActive,
  busy,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!menuOpen) return undefined;

    const handleOutside = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  let statusLabel;
  let statusClass;
  if (!monitor.isActive) {
    statusLabel = 'Paused';
    statusClass = 'status-paused';
  } else if (monitor.status === 'up') {
    statusLabel = 'Up';
    statusClass = 'status-up';
  } else if (monitor.status === 'down') {
    statusLabel = 'Down';
    statusClass = 'status-down';
  } else {
    statusLabel = 'Unknown';
    statusClass = 'status-paused';
  }

  const sparkPoints = buildSparklinePoints(checks);

  const recent30 = [...checks].slice(0, 30).reverse();
  const segments = Array.from({ length: 30 }, (_, i) => {
    const offset = 30 - recent30.length;
    return i >= offset ? recent30[i - offset] : null;
  });

  return (
    <div
      className="monitor-row"
      onClick={() => navigate(`/monitors/${monitor._id}`)}
    >
      <div className={`status-cell ${statusClass}`}>
        <span className="status-dot" aria-hidden="true" />
        <span>{statusLabel}</span>
      </div>

      <div className="monitor-identity">
        <Link
          className="monitor-name"
          to={`/monitors/${monitor._id}`}
          onClick={(e) => e.stopPropagation()}
        >
          {monitor.name}
        </Link>
        <span className="monitor-url mono">{monitor.url}</span>
      </div>

      <svg className="sparkline-svg" viewBox="0 0 88 24" aria-hidden="true">
        {sparkPoints ? (
          <polyline fill="none" stroke="#0f5f5c" strokeWidth="1.5" points={sparkPoints} />
        ) : (
          <line x1="2" y1="12" x2="86" y2="12" stroke="#dedbd3" strokeWidth="1.5" />
        )}
      </svg>

      <div className="uptime-bar" aria-label="Last 30 checks">
        {segments.map((check, index) => {
          if (!check) {
            return <span key={index} className="uptime-seg" title="No check recorded" />;
          }
          const timeText = new Date(check.createdAt).toLocaleString();
          const label = check.isUp
            ? `${timeText} · Up (${check.responseTimeMs ?? '--'} ms)`
            : `${timeText} · Down (${check.statusCode || check.error || 'Error'})`;
          return (
            <span
              key={check._id || index}
              className={`uptime-seg ${check.isUp ? 'uptime-seg-up' : 'uptime-seg-down'}`}
              title={label}
            />
          );
        })}
      </div>

      <span className="row-metric mono">
        {responseTimeMs === null || responseTimeMs === undefined ? '--' : `${responseTimeMs} ms`}
      </span>

      <span className="row-time mono">{formatRelativeTime(monitor.lastCheckedAt, nowMs)}</span>

      <div
        className="row-menu-wrap"
        ref={menuWrapRef}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="row-menu-btn"
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`Actions for ${monitor.name}`}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <circle cx="3" cy="8" r="1.4" />
            <circle cx="8" cy="8" r="1.4" />
            <circle cx="13" cy="8" r="1.4" />
          </svg>
        </button>

        {menuOpen && (
          <div className="row-menu" role="menu">
            <button
              className="row-menu-item"
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => {
                setMenuOpen(false);
                onToggleActive(monitor);
              }}
            >
              {monitor.isActive ? 'Pause' : 'Resume'}
            </button>
            <button
              className="row-menu-item row-menu-item-danger"
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => {
                setMenuOpen(false);
                onDelete(monitor);
              }}
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
