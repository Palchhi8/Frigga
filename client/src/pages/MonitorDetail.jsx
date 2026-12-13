import { useState, useEffect } from 'react';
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

function badgeClassFor(status) {
  if (status === 'up') return 'badge-up';
  if (status === 'down') return 'badge-down';
  return 'badge-unknown';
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

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError('');
      setNotFound(false);
      try {
        const [monitorsRes, checksRes, incidentsRes, statsRes] = await Promise.all([
          api.get('/monitors'),
          api.get(`/monitors/${id}/checks`),
          api.get(`/monitors/${id}/incidents`),
          api.get(`/monitors/${id}/stats`),
        ]);

        const found = monitorsRes.data.find((item) => item._id === id);
        if (!found) {
          setNotFound(true);
          return;
        }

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
    };

    fetchData();
  }, [id]);

  if (loading) return <p>Loading monitor...</p>;

  if (notFound || !monitor) {
    return (
      <div>
        <h1>Monitor not found</h1>
        <p>This monitor doesn’t exist or you don’t have access to it.</p>
        <Link to="/">Back to dashboard</Link>
      </div>
    );
  }

  if (error) return <p>{error}</p>;

  // Checks come back newest first, so reverse them for the chart.
  const chartData = [...checks].reverse().map((check) => ({
    time: new Date(check.createdAt).toLocaleTimeString(),
    responseTimeMs: check.responseTimeMs,
  }));

  const totalIncidents = stats?.totalIncidents ?? incidents.length;

  return (
    <div>
      <Link to="/">← Back to dashboard</Link>

      <h1>{monitor.name}</h1>
      <p>{monitor.url}</p>
      <p>
        Status: <span className={badgeClassFor(monitor.status)}>{monitor.status}</span>
      </p>
      <p>Active: {monitor.isActive ? 'Yes' : 'No'}</p>
      <p>Interval: every {monitor.intervalMinutes} minutes</p>
      <p>
        Last checked:{' '}
        {monitor.lastCheckedAt ? new Date(monitor.lastCheckedAt).toLocaleString() : 'Never'}
      </p>

      <h2>Stats (last 24 hours)</h2>
      <div className="stats-grid">
        <div className="stat-card">
          <p className="stat-value">
            {stats ? `${stats.uptimePercentage.toFixed(1)}%` : '-'}
          </p>
          <p className="stat-label">Uptime (24h)</p>
        </div>
        <div className="stat-card">
          <p className="stat-value">
            {stats ? `${Math.round(stats.avgResponseTimeMs)} ms` : '-'}
          </p>
          <p className="stat-label">Average response time</p>
        </div>
        <div className="stat-card">
          <p className="stat-value">{totalIncidents}</p>
          <p className="stat-label">Total incidents</p>
        </div>
      </div>

      <h2>Response time</h2>
      {chartData.length === 0 ? (
        <p>No checks yet. Results will appear here once this monitor has been checked.</p>
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="responseTimeMs" name="Response time (ms)" connectNulls />
          </LineChart>
        </ResponsiveContainer>
      )}

      <h2>Incidents</h2>
      {incidents.length === 0 ? (
        <p>No incidents.</p>
      ) : (
        <table className="incident-table">
          <thead>
            <tr>
              <th>Started</th>
              <th>Resolved</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {incidents.map((incident) => (
              <tr key={incident._id}>
                <td>{new Date(incident.startedAt).toLocaleString()}</td>
                <td>
                  {incident.resolvedAt ? new Date(incident.resolvedAt).toLocaleString() : 'Ongoing'}
                </td>
                <td>{incident.reason || 'No reason recorded'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
