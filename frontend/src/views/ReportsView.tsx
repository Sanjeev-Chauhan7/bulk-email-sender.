import React, { useState, useEffect } from 'react';
import { BarChart3, Search, Download, Trash, RefreshCw, FileText, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';

interface EmailLog {
  id: string;
  email: string;
  status: 'Sent' | 'Failed' | 'Error';
  message?: string;
  timestamp: string;
  firstName?: string;
  company?: string;
  subject?: string;
}

interface Stats {
  total: number;
  sent: number;
  failed: number;
  errors: number;
}

export const ReportsView: React.FC = () => {
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, sent: 0, failed: 0, errors: 0 });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Alert/Notifications
  const [alert, setAlert] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  const fetchReportData = async (silent: boolean = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/report');
      const data = await res.json();
      if (data.success && data.data) {
        setLogs(data.data.logs || []);
        
        // Calculate/get statistics
        const backendStats = data.data.stats;
        if (backendStats) {
          setStats({
            total: backendStats.total || 0,
            sent: backendStats.sent || 0,
            failed: backendStats.failed || 0,
            errors: backendStats.errors || 0
          });
        }
      }
    } catch (e) {
      console.error(e);
      if (!silent) {
        setAlert({ type: 'danger', message: 'Failed to load report data.' });
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, []);

  const handleClearLogs = async () => {
    if (!window.confirm('Are you sure you want to permanently clear all transmission logs? This cannot be undone.')) return;
    
    try {
      const res = await fetch('/report/clear', { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setAlert({ type: 'success', message: '✅ All logs successfully cleared.' });
        setLogs([]);
        setStats({ total: 0, sent: 0, failed: 0, errors: 0 });
      } else {
        setAlert({ type: 'danger', message: data.message || 'Failed to clear logs.' });
      }
    } catch (e) {
      setAlert({ type: 'danger', message: 'Error clearing logs.' });
    }
  };

  const handleExport = (type: 'csv' | 'json') => {
    window.open(`/report/export/${type}`, '_blank');
  };

  // Filter logs by search term
  const filteredLogs = logs.filter((log) => {
    const emailMatch = log.email.toLowerCase().includes(searchTerm.toLowerCase());
    const nameMatch = log.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) || false;
    const subjectMatch = log.subject?.toLowerCase().includes(searchTerm.toLowerCase()) || false;
    return emailMatch || nameMatch || subjectMatch;
  });

  return (
    <div className="reports-view">
      <div className="glass-card-header" style={{ marginBottom: '2rem' }}>
        <h3 className="glass-card-title">
          <BarChart3 size={20} />
          <span>Delivery Reports & Analytics</span>
        </h3>
        
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => fetchReportData(false)} title="Reload Data">
            <RefreshCw size={16} />
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => handleExport('csv')} title="Export CSV" disabled={logs.length === 0}>
            <Download size={16} /> CSV
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => handleExport('json')} title="Export JSON" disabled={logs.length === 0}>
            <FileText size={16} /> JSON
          </button>
          <button className="btn btn-danger btn-sm" onClick={handleClearLogs} title="Clear Database Logs" disabled={logs.length === 0}>
            <Trash size={16} /> Clear Logs
          </button>
        </div>
      </div>

      {alert && (
        <div className={`alert-banner ${alert.type}`} style={{ marginBottom: '1.5rem' }}>
          <span>{alert.message}</span>
        </div>
      )}

      {/* Stats Dashboard Grid */}
      <div className="stats-row">
        <div className="stat-card-glass">
          <div className="stat-label">Total Transmission Attempts</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat-card-glass success">
          <div className="stat-label" style={{ color: 'var(--color-success)' }}>Emails Successfully Sent</div>
          <div className="stat-value" style={{ color: 'var(--color-success)' }}>{stats.sent}</div>
        </div>
        <div className="stat-card-glass danger">
          <div className="stat-label" style={{ color: 'var(--color-danger)' }}>Delivery Failures</div>
          <div className="stat-value" style={{ color: 'var(--color-danger)' }}>{stats.failed}</div>
        </div>
        <div className="stat-card-glass warning">
          <div className="stat-label" style={{ color: 'var(--color-warning)' }}>SMTP / Port Errors</div>
          <div className="stat-value" style={{ color: 'var(--color-warning)' }}>{stats.errors}</div>
        </div>
      </div>

      {/* Logs Listing */}
      <div className="glass-card">
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="form-control"
              style={{ paddingLeft: '2.5rem' }}
              placeholder="Search logs by email, name, or subject..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              disabled={logs.length === 0}
            />
          </div>
        </div>

        {loading ? (
          <div className="spinner-center">
            <div className="spinner spinner-lg"></div>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 0', color: 'var(--text-secondary)' }}>
            <BarChart3 size={32} style={{ marginBottom: '1rem', opacity: 0.5 }} />
            <p>No dispatch logs found matching your request.</p>
          </div>
        ) : (
          <div className="preview-table-container">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Recipient / Contact</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Log Details / Errors</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => {
                  let statusBadgeColor = 'var(--text-secondary)';
                  let statusIcon = null;
                  
                  if (log.status === 'Sent') {
                    statusBadgeColor = 'var(--color-success)';
                    statusIcon = <CheckCircle size={14} style={{ color: statusBadgeColor }} />;
                  } else if (log.status === 'Failed') {
                    statusBadgeColor = 'var(--color-danger)';
                    statusIcon = <XCircle size={14} style={{ color: statusBadgeColor }} />;
                  } else if (log.status === 'Error') {
                    statusBadgeColor = 'var(--color-warning)';
                    statusIcon = <AlertTriangle size={14} style={{ color: statusBadgeColor }} />;
                  }

                  return (
                    <tr key={log.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{log.firstName || 'Contact'}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{log.email}</div>
                        {log.company && <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{log.company}</div>}
                      </td>
                      <td>{log.subject || <span style={{ color: 'var(--text-muted)' }}>(No Subject)</span>}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, color: statusBadgeColor, fontSize: '0.8rem' }}>
                          {statusIcon}
                          <span>{log.status.toUpperCase()}</span>
                        </div>
                      </td>
                      <td style={{ maxWidth: '300px', fontSize: '0.8rem', color: log.status === 'Sent' ? 'var(--text-secondary)' : '#fda4af' }}>
                        {log.message || <span style={{ color: 'var(--text-muted)' }}>Success</span>}
                      </td>
                      <td style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
export default ReportsView;
