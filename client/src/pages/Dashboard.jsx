import { useState, useEffect, useCallback } from 'react';
import api from '../api/axios';
import MonitorCard from '../components/MonitorCard';

export default function Dashboard() {
  const [monitors, setMonitors] = useState([]);
  const [responseTimes, setResponseTimes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState(5);
  const [formError, setFormError] = useState('');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const fetchMonitors = useCallback(async (showLoading = true) => {
    try {
      const res = await api.get('/monitors');
      setMonitors(res.data);
      setError('');
      await Promise.allSettled(
        res.data.map(async (monitor) => {
          const checkRes = await api.get(`/monitors/${monitor._id}/checks`);
          const latest = checkRes.data[0];
          setResponseTimes((prev) => ({
            ...prev,
            [monitor._id]: latest ? latest.responseTimeMs : null,
          }));
        })
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load monitors');
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const loadMonitors = async () => {
      await fetchMonitors();
    };
    loadMonitors();

    // Refresh silently in the background so statuses stay current
    // without flashing the full-page loading state.
    const timer = setInterval(() => fetchMonitors(false), 30000);
    return () => clearInterval(timer);
  }, [fetchMonitors]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setFormError('');
    setAdding(true);
    try {
      await api.post('/monitors', { name, url, intervalMinutes: Number(intervalMinutes) });
      setName('');
      setUrl('');
      setIntervalMinutes(5);
      await fetchMonitors(false);
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to add monitor');
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (monitor) => {
    if (!window.confirm(`Delete monitor "${monitor.name}"?`)) return;
    setBusyId(monitor._id);
    setError('');
    try {
      await api.delete(`/monitors/${monitor._id}`);
      setMonitors((prev) => prev.filter((m) => m._id !== monitor._id));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete monitor');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (monitor) => {
    setBusyId(monitor._id);
    setError('');
    try {
      const res = await api.put(`/monitors/${monitor._id}`, {
        isActive: !monitor.isActive,
      });
      setMonitors((prev) => prev.map((m) => (m._id === monitor._id ? res.data : m)));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update monitor');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <p>Loading monitors...</p>;

  return (
    <div>
      <h1>Dashboard</h1>

      <form onSubmit={handleAdd}>
        <h2>Add monitor</h2>
        {formError && <p>{formError}</p>}
        <div>
          <label htmlFor="monitor-name">Name</label>
          <input id="monitor-name" name="name" type="text" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="monitor-url">URL</label>
          <input id="monitor-url" name="url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="monitor-interval">Interval (minutes)</label>
          <input
            id="monitor-interval"
            name="intervalMinutes"
            type="number"
            min="1"
            max="60"
            value={intervalMinutes}
            onChange={(e) => setIntervalMinutes(e.target.value)}
            required
          />
        </div>
        <button type="submit" disabled={adding}>
          {adding ? 'Adding...' : 'Add monitor'}
        </button>
      </form>

      {error && <p>{error}</p>}

      {monitors.length === 0 ? (
        <p>No monitors yet, add your first one</p>
      ) : (
        monitors.map((monitor) => (
          <MonitorCard
            key={monitor._id}
            monitor={monitor}
            responseTimeMs={responseTimes[monitor._id]}
            onDelete={handleDelete}
            onToggleActive={handleToggleActive}
            busy={busyId === monitor._id}
          />
        ))
      )}
    </div>
  );
}
