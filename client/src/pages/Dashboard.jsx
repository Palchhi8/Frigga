import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../api/axios';
import MonitorCard from '../components/MonitorCard';
import Modal from '../components/Modal';

export default function Dashboard() {
  const [monitors, setMonitors] = useState([]);
  const [checksByMonitor, setChecksByMonitor] = useState({});
  const [responseTimes, setResponseTimes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState(5);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [adding, setAdding] = useState(false);

  const [busyId, setBusyId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('status');

  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef(null);

  const [lastUpdatedAt, setLastUpdatedAt] = useState(() => Date.now());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToast('');
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const fetchMonitors = useCallback(async (showLoading = true) => {
    try {
      const res = await api.get('/monitors');
      setMonitors(res.data);
      setError('');
      const updated = Date.now();
      setLastUpdatedAt(updated);
      setNowMs(updated);

      await Promise.allSettled(
        res.data.map(async (monitor) => {
          const checkRes = await api.get(`/monitors/${monitor._id}/checks`);
          const list = checkRes.data;
          const latest = list[0];
          setChecksByMonitor((prev) => ({ ...prev, [monitor._id]: list }));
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
    // without flashing the skeleton loading state.
    const timer = setInterval(() => fetchMonitors(false), 30000);
    return () => clearInterval(timer);
  }, [fetchMonitors]);

  useEffect(() => {
    const clock = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(clock);
  }, []);

  const closeAddModal = () => {
    setAddOpen(false);
    setFieldErrors({});
    setFormError('');
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setFormError('');

    const nextErrors = {};
    if (!name.trim()) {
      nextErrors.name = 'Name is required';
    }
    if (!url.trim()) {
      nextErrors.url = 'URL is required';
    }
    const intervalNum = Number(intervalMinutes);
    if (!Number.isInteger(intervalNum) || intervalNum < 1 || intervalNum > 60) {
      nextErrors.intervalMinutes = 'Interval must be between 1 and 60 minutes';
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setAdding(true);
    try {
      await api.post('/monitors', { name, url, intervalMinutes: intervalNum });
      setName('');
      setUrl('');
      setIntervalMinutes(5);
      setAddOpen(false);
      showToast('Monitor added');
      await fetchMonitors(false);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to add monitor';
      if (msg.toLowerCase().includes('url') || msg.toLowerCase().includes('private')) {
        setFieldErrors({ url: msg });
      } else {
        setFormError(msg);
      }
    } finally {
      setAdding(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusyId(target._id);
    setError('');
    try {
      await api.delete(`/monitors/${target._id}`);
      setMonitors((prev) => prev.filter((m) => m._id !== target._id));
      setDeleteTarget(null);
      showToast('Monitor deleted');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete monitor');
      setDeleteTarget(null);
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
      showToast(res.data.isActive ? 'Monitor resumed' : 'Monitor paused');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update monitor');
    } finally {
      setBusyId(null);
    }
  };

  const totalMonitors = monitors.length;
  const upMonitors = monitors.filter((m) => m.isActive && m.status === 'up').length;
  const downMonitors = monitors.filter((m) => m.isActive && m.status === 'down').length;
  const pausedMonitors = monitors.filter((m) => !m.isActive).length;

  const secondsSinceUpdate = Math.max(0, Math.floor((nowMs - lastUpdatedAt) / 1000));

  const query = searchQuery.trim().toLowerCase();
  const filteredMonitors = monitors
    .filter((monitor) => {
      if (statusFilter === 'up' && (!monitor.isActive || monitor.status !== 'up')) return false;
      if (statusFilter === 'down' && (!monitor.isActive || monitor.status !== 'down')) return false;
      if (statusFilter === 'paused' && monitor.isActive) return false;
      if (
        query &&
        !monitor.name.toLowerCase().includes(query) &&
        !monitor.url.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'responseTime') {
        const ra = responseTimes[a._id];
        const rb = responseTimes[b._id];
        const va = typeof ra === 'number' ? ra : Number.MAX_SAFE_INTEGER;
        const vb = typeof rb === 'number' ? rb : Number.MAX_SAFE_INTEGER;
        return va - vb;
      }
      const rank = (m) => {
        if (!m.isActive) return 3;
        if (m.status === 'down') return 0;
        if (m.status === 'unknown') return 1;
        return 2;
      };
      const diff = rank(a) - rank(b);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });

  return (
    <div className="page">
      <div className="page-top">
        <div>
          <h1>Monitors</h1>
          <p className="summary-strip num">
            <span>{totalMonitors} {totalMonitors === 1 ? 'monitor' : 'monitors'}</span>
            <span>·</span>
            <span>{upMonitors} up</span>
            <span>·</span>
            <span className={downMonitors > 0 ? 'summary-down' : ''}>{downMonitors} down</span>
            <span>·</span>
            <span>{pausedMonitors} paused</span>
          </p>
        </div>

        <div className="refresh-meta">
          <span className="mono">Updated {secondsSinceUpdate}s ago</span>
          <button
            className="btn-text"
            type="button"
            onClick={() => fetchMonitors(false)}
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Filter monitors">
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === 'all'}
            className={`filter-tab ${statusFilter === 'all' ? 'filter-tab-active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            All ({totalMonitors})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === 'up'}
            className={`filter-tab ${statusFilter === 'up' ? 'filter-tab-active' : ''}`}
            onClick={() => setStatusFilter('up')}
          >
            Up ({upMonitors})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === 'down'}
            className={`filter-tab ${statusFilter === 'down' ? 'filter-tab-active' : ''}`}
            onClick={() => setStatusFilter('down')}
          >
            Down ({downMonitors})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === 'paused'}
            className={`filter-tab ${statusFilter === 'paused' ? 'filter-tab-active' : ''}`}
            onClick={() => setStatusFilter('paused')}
          >
            Paused ({pausedMonitors})
          </button>
        </div>

        <div className="toolbar-controls">
          <input
            className="input search-input"
            type="search"
            aria-label="Search monitors"
            placeholder="Search name or URL"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <select
            className="select sort-select"
            aria-label="Sort monitors"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="status">Sort: Status</option>
            <option value="name">Sort: Name</option>
            <option value="responseTime">Sort: Response time</option>
          </select>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => setAddOpen(true)}
          >
            Add monitor
          </button>
        </div>
      </div>

      {error && (
        <div className="inline-banner" role="alert">
          <span>{error}</span>
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => fetchMonitors(true)}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="monitor-list" aria-label="Loading monitors">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="skeleton-row">
              <div className="skeleton-bar" />
              <div className="skeleton-bar" />
              <div className="skeleton-bar" />
              <div className="skeleton-bar" />
            </div>
          ))}
        </div>
      ) : monitors.length === 0 ? (
        <div className="panel empty-panel">
          <p className="muted-text">
            No monitors yet. Add a URL to start checking it every few minutes.
          </p>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => setAddOpen(true)}
          >
            Add monitor
          </button>
        </div>
      ) : filteredMonitors.length === 0 ? (
        <div className="panel empty-panel">
          <p className="muted-text">No monitors match the current filter.</p>
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setSearchQuery('');
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="monitor-list">
          {filteredMonitors.map((monitor) => (
            <MonitorCard
              key={monitor._id}
              monitor={monitor}
              checks={checksByMonitor[monitor._id]}
              responseTimeMs={responseTimes[monitor._id]}
              nowMs={nowMs}
              onDelete={(item) => setDeleteTarget(item)}
              onToggleActive={handleToggleActive}
              busy={busyId === monitor._id}
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={addOpen}
        onClose={closeAddModal}
        title="Add monitor"
        titleId="add-monitor-title"
      >
        {formError && <div className="form-error">{formError}</div>}
        <form className="form-stack" onSubmit={handleAdd} noValidate>
          <div className="form-field">
            <label htmlFor="monitor-name">Name</label>
            <input
              className={`input ${fieldErrors.name ? 'input-error' : ''}`}
              id="monitor-name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
          </div>
          <div className="form-field">
            <label htmlFor="monitor-url">URL</label>
            <input
              className={`input mono ${fieldErrors.url ? 'input-error' : ''}`}
              id="monitor-url"
              name="url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
            {fieldErrors.url && <p className="field-error">{fieldErrors.url}</p>}
          </div>
          <div className="form-field">
            <label htmlFor="monitor-interval">Interval (minutes)</label>
            <input
              className={`input mono ${fieldErrors.intervalMinutes ? 'input-error' : ''}`}
              id="monitor-interval"
              name="intervalMinutes"
              type="number"
              min="1"
              max="60"
              value={intervalMinutes}
              onChange={(e) => setIntervalMinutes(e.target.value)}
              required
            />
            {fieldErrors.intervalMinutes && (
              <p className="field-error">{fieldErrors.intervalMinutes}</p>
            )}
          </div>
          <div className="modal-actions">
            <button className="btn btn-secondary" type="button" onClick={closeAddModal}>
              Cancel
            </button>
            <button className="btn btn-primary" type="submit" disabled={adding}>
              {adding ? 'Adding...' : 'Add monitor'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete monitor"
        titleId="delete-monitor-title"
      >
        <p className="muted-text">
          Delete "{deleteTarget?.name}"? This removes the monitor and its check history.
        </p>
        <div className="modal-actions">
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </button>
          <button
            className="btn btn-danger"
            type="button"
            disabled={busyId === deleteTarget?._id}
            onClick={confirmDelete}
          >
            {busyId === deleteTarget?._id ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </Modal>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
