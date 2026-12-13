import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import api from '../api/axios';

function formatDuration(startedAt, resolvedAt) {
  if (!resolvedAt) return '--';
  const mins = Math.max(1, Math.round((new Date(resolvedAt) - new Date(startedAt)) / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
}

function PlainTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0].payload;
  return (
    <div className="chart-tooltip mono">
      <div>{point.time}</div>
      <div>
        {point.responseTimeMs !== null && point.responseTimeMs !== undefined
          ? `${point.responseTimeMs} ms`
          : '--'}
      </div>
    </div>
  );
}

export default function MonitorDetail() {
  const { id } = useParams();
  const [monitor, setMonitor] = useState(null);
  const [stats, setStats] = useState(null);
  const [checks, setChecks] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const [range, setRange] = useState(50);

  const fetchData = useCallback(async (showLoading = false) => {
    if (showLoading) {
      setLoading(true);
    }
    try {
      const [monitorsRes, checksRes, incidentsRes, statsRes] = await Promise.all([
        api.get('/monitors'),
        api.get(`/monitors/${id}/checks`),
        api.get(`/monitors/${id}/incidents`),
        api.get(`/monitors/${id}/stats`),
      ]);

      setError('');
      const found = monitorsRes.data.find((item) => item._id === id);
      if (!found) {
        setNotFound(true);
        return;
      }

      setNotFound(false);
      setMonitor(found);
      setChecks(checksRes.data);
      setIncidents(incidentsRes.data);
      setStats(statsRes.data);
    } catch (err) {
      if (err.response?.status === 404) {
        setNotFound(true);
      } else {
        setError(err.response?.data?.message || 'Failed to load monitor');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const load = async () => {
      await fetchData(false);
    };
    load();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="page">
        <div className="monitor-list" aria-label="Loading monitor">
          <div className="skeleton-row">
            <div className="skeleton-bar" />
            <div className="skeleton-bar" />
            <div className="skeleton-bar" />
            <div className="skeleton-bar" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page">
        <div className="breadcrumb">
          <Link to="/">Monitors</Link>
          <span>/</span>
          <span>Error</span>
        </div>
        <div className="inline-banner" role="alert">
          <span>{error}</span>
          <button className="btn btn-secondary" type="button" onClick={() => fetchData(true)}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (notFound || !monitor) {
    return (
      <div className="page">
        <div className="breadcrumb">
          <Link to="/">Monitors</Link>
          <span>/</span>
          <span>Not found</span>
        </div>
        <div className="panel empty-panel">
          <h1>Monitor not found</h1>
          <p className="muted-text">This monitor does not exist or you do not have access to it.</p>
          <Link className="btn btn-secondary" to="/">
            Back to monitors
          </Link>
        </div>
      </div>
    );
  }

  let statusLabel = 'Unknown';
  let statusClass = 'status-paused';
  if (!monitor.isActive) {
    statusLabel = 'Paused';
    statusClass = 'status-paused';
  } else if (monitor.status === 'up') {
    statusLabel = 'Up';
    statusClass = 'status-up';
  } else if (monitor.status === 'down') {
    statusLabel = 'Down';
    statusClass = 'status-down';
  }

  const slicedChecks = checks.slice(0, range);
  // Checks come back newest first, so reverse them for the chart.
  const chartData = [...slicedChecks].reverse().map((check) => ({
    time: new Date(check.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    responseTimeMs: check.responseTimeMs,
  }));

  const latestCheck = checks[0];
  const lastResponseText =
    latestCheck && typeof latestCheck.responseTimeMs === 'number'
      ? `${latestCheck.responseTimeMs} ms`
      : '--';

  const totalIncidents = stats?.totalIncidents ?? 0;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(monitor.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  return (
    <div className="page">
      <div className="breadcrumb">
        <Link to="/">Monitors</Link>
        <span>/</span>
        <span>{monitor.name}</span>
      </div>

      <div className="detail-header">
        <div>
          <h1>{monitor.name}</h1>
          <div className="detail-url-row">
            <span className="detail-url mono">{monitor.url}</span>
            <button className="btn-text" type="button" onClick={handleCopyUrl}>
              {copied ? 'Copied' : 'Copy URL'}
            </button>
          </div>
        </div>

        <div className="detail-status-meta">
          <div className={`status-cell ${statusClass}`}>
            <span className="status-dot" aria-hidden="true" />
            <span>{statusLabel}</span>
          </div>
          <span className="mono">Every {monitor.intervalMinutes} min</span>
        </div>
      </div>

      <div className="metrics-strip">
        <div className="metric-cell">
          <span className="section-label">Uptime (24h)</span>
          <span className="metric-value mono">
            {stats ? `${stats.uptimePercentage.toFixed(1)}%` : '--'}
          </span>
        </div>
        <div className="metric-cell">
          <span className="section-label">Average response</span>
          <span className="metric-value mono">
            {stats ? `${Math.round(stats.avgResponseTimeMs)} ms` : '--'}
          </span>
        </div>
        <div className="metric-cell">
          <span className="section-label">Last response</span>
          <span className="metric-value mono">{lastResponseText}</span>
        </div>
        <div className="metric-cell">
          <span className="section-label">Total incidents</span>
          <span className="metric-value mono">{totalIncidents}</span>
        </div>
      </div>

      <div className="panel section-panel">
        <div className="section-header">
          <h2 className="section-label">Response time</h2>
          <div className="filter-tabs" role="tablist" aria-label="Chart range">
            <button
              type="button"
              role="tab"
              aria-selected={range === 20}
              className={`filter-tab ${range === 20 ? 'filter-tab-active' : ''}`}
              onClick={() => setRange(20)}
            >
              Last 20
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={range === 50}
              className={`filter-tab ${range === 50 ? 'filter-tab-active' : ''}`}
              onClick={() => setRange(50)}
            >
              Last 50
            </button>
          </div>
        </div>

        {chartData.length === 0 ? (
          <p className="muted-text">
            No checks yet. Results will appear after the next scheduled check.
          </p>
        ) : (
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData}>
                <CartesianGrid vertical={false} stroke="#dedbd3" />
                <XAxis
                  dataKey="time"
                  stroke="#6f6b63"
                  tickLine={false}
                  axisLine={{ stroke: '#dedbd3' }}
                  style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 }}
                />
                <YAxis
                  stroke="#6f6b63"
                  tickLine={false}
                  axisLine={false}
                  unit=" ms"
                  style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 }}
                />
                <Tooltip content={<PlainTooltip />} />
                <Line
                  type="monotone"
                  dataKey="responseTimeMs"
                  stroke="#0f5f5c"
                  strokeWidth={1.75}
                  dot={false}
                  activeDot={{ r: 4, fill: '#0f5f5c' }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="panel section-panel">
        <h2 className="section-label">Incidents</h2>
        {incidents.length === 0 ? (
          <p className="muted-text">No incidents recorded.</p>
        ) : (
          <div className="table-wrap">
            <table className="incident-table">
              <thead>
                <tr>
                  <th>Started</th>
                  <th>Resolved</th>
                  <th>Duration</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((incident) => (
                  <tr key={incident._id}>
                    <td className="mono">{new Date(incident.startedAt).toLocaleString()}</td>
                    <td className="mono">
                      {incident.resolvedAt ? (
                        new Date(incident.resolvedAt).toLocaleString()
                      ) : (
                        <span className="ongoing-text">Ongoing</span>
                      )}
                    </td>
                    <td className="mono">
                      {formatDuration(incident.startedAt, incident.resolvedAt)}
                    </td>
                    <td>{incident.reason || 'No reason recorded'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
