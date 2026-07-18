import React, { useState, useEffect } from 'react';
import { Settings, Plus, Eye, Star, Pencil, Trash, X } from 'lucide-react';

interface SMTPConfig {
  id: string;
  name: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  fromEmail: string;
  fromName: string;
  isDefault: boolean;
  createdAt: string;
}

export const ConfigsView: React.FC = () => {
  const [configs, setConfigs] = useState<SMTPConfig[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  
  // Active configurations details
  const [selectedConfig, setSelectedConfig] = useState<SMTPConfig | null>(null);
  
  // Form states
  const [name, setName] = useState('');
  const [host, setHost] = useState('');
  const [port, setPort] = useState(587);
  const [secure, setSecure] = useState(false);
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [fromName, setFromName] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  
  // UI notifications
  const [alert, setAlert] = useState<{ type: 'success' | 'danger' | 'info'; message: string } | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  const fetchConfigs = async () => {
    try {
      const res = await fetch('/config/smtp');
      const data = await res.json();
      if (data.success) {
        setConfigs(data.userConfigs || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfigs();
  }, []);

  const triggerAlert = (type: 'success' | 'danger' | 'info', message: string) => {
    setAlert({ type, message });
    setTimeout(() => {
      setAlert(null);
    }, 6000);
  };

  // Process App Passwords for Gmail
  const cleanPassword = (p: string, h: string) => {
    if (!p) return p;
    const trimmed = p.trim();
    if (h.toLowerCase().includes('gmail')) {
      return trimmed.replace(/\s+/g, '');
    }
    return trimmed;
  };

  const handleTestConnection = async (isEdit: boolean = false) => {
    setFormLoading(true);
    const targetHost = host;
    const targetPassword = pass;
    
    if (!targetHost || !user || (!isEdit && !targetPassword)) {
      triggerAlert('danger', 'Please fill in Host, Username, and Password to test.');
      setFormLoading(false);
      return;
    }

    try {
      triggerAlert('info', '🔍 Testing SMTP connection...');
      const payload = {
        host: targetHost,
        port: Number(port),
        secure,
        user,
        pass: cleanPassword(targetPassword, targetHost)
      };

      const res = await fetch('/config/smtp/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        triggerAlert('success', '✅ SMTP connection test successful! Configuration is working.');
      } else {
        triggerAlert('danger', data.message || '❌ SMTP connection test failed.');
      }
    } catch (e) {
      triggerAlert('danger', '❌ Error testing SMTP connection.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleCreateConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);

    if (!name || !host || !user || !pass || !fromEmail) {
      triggerAlert('danger', 'Please fill in all required fields.');
      setFormLoading(false);
      return;
    }

    try {
      const payload = {
        name,
        host,
        port: Number(port),
        secure,
        user,
        pass: cleanPassword(pass, host),
        fromEmail,
        fromName,
        isDefault
      };

      const res = await fetch('/config/smtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        triggerAlert('success', '✅ SMTP Configuration saved successfully.');
        setIsAddOpen(false);
        resetForm();
        fetchConfigs();
      } else {
        triggerAlert('danger', data.message || 'Failed to save configuration.');
      }
    } catch (e) {
      triggerAlert('danger', 'Error saving configuration.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleEditConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConfig) return;
    setFormLoading(true);

    try {
      const payload: any = {
        name,
        host,
        port: Number(port),
        secure,
        user,
        fromEmail,
        fromName,
        isDefault
      };

      if (pass && pass.trim() !== '') {
        payload.pass = cleanPassword(pass, host);
      }

      const res = await fetch(`/config/smtp/${selectedConfig.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        triggerAlert('success', '✅ SMTP Configuration updated successfully.');
        setIsEditOpen(false);
        resetForm();
        fetchConfigs();
      } else {
        triggerAlert('danger', data.message || 'Failed to update configuration.');
      }
    } catch (e) {
      triggerAlert('danger', 'Error updating configuration.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteConfig = async (id: string, configName: string) => {
    if (!window.confirm(`Are you sure you want to delete SMTP configuration "${configName}"?`)) return;

    try {
      const res = await fetch(`/config/smtp/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        triggerAlert('success', '✅ SMTP Configuration deleted successfully.');
        fetchConfigs();
      } else {
        triggerAlert('danger', data.message || 'Failed to delete configuration.');
      }
    } catch (e) {
      triggerAlert('danger', 'Error deleting configuration.');
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      const res = await fetch(`/config/smtp/${id}/default`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        triggerAlert('success', '✅ Default SMTP configuration updated.');
        fetchConfigs();
      } else {
        triggerAlert('danger', data.message || 'Failed to set default configuration.');
      }
    } catch (e) {
      triggerAlert('danger', 'Error setting default configuration.');
    }
  };

  const openAddModal = () => {
    resetForm();
    setIsAddOpen(true);
  };

  const openEditModal = (config: SMTPConfig) => {
    setSelectedConfig(config);
    setName(config.name);
    setHost(config.host);
    setPort(config.port);
    setSecure(config.secure);
    setUser(config.user);
    setPass(''); // keep blank for editing unless changed
    setFromEmail(config.fromEmail);
    setFromName(config.fromName || '');
    setIsDefault(config.isDefault);
    setIsEditOpen(true);
  };

  const openViewModal = (config: SMTPConfig) => {
    setSelectedConfig(config);
    setIsViewOpen(true);
  };

  const resetForm = () => {
    setName('');
    setHost('');
    setPort(587);
    setSecure(false);
    setUser('');
    setPass('');
    setFromEmail('');
    setFromName('');
    setIsDefault(false);
    setSelectedConfig(null);
  };

  return (
    <div className="configs-view">
      <div className="glass-card-header" style={{ marginBottom: '2rem' }}>
        <h3 className="glass-card-title">
          <Settings size={20} />
          <span>My SMTP Configurations</span>
        </h3>
        <button className="btn btn-primary btn-sm" onClick={openAddModal}>
          <Plus size={16} /> Add Configuration
        </button>
      </div>

      {alert && (
        <div className={`alert-banner ${alert.type}`}>
          <span>{alert.message}</span>
        </div>
      )}

      {loading ? (
        <div className="spinner-center">
          <div className="spinner spinner-lg"></div>
        </div>
      ) : configs.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '3.5rem 2rem' }}>
          <Settings size={48} style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }} />
          <h4 style={{ marginBottom: '0.5rem' }}>No SMTP Configurations</h4>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            Configure your custom outgoing SMTP servers to compose campaigns.
          </p>
          <button className="btn btn-primary" onClick={openAddModal}>
            <Plus size={16} /> Add Your First Config
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
          {configs.map((config) => (
            <div key={config.id} className="glass-card" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', borderTop: config.isDefault ? '4px solid var(--color-success)' : '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <h4 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{config.name}</h4>
                {config.isDefault && <span className="badge-default">DEFAULT</span>}
              </div>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                <div>Host: <strong style={{ color: 'var(--text-primary)' }}>{config.host}:{config.port}</strong></div>
                <div>Sender: <strong style={{ color: 'var(--text-primary)' }}>{config.fromName ? `"${config.fromName}" ` : ''}&lt;{config.fromEmail}&gt;</strong></div>
                <div>User: <strong style={{ color: 'var(--text-primary)' }}>{config.user}</strong></div>
                <div>Security: <strong style={{ color: 'var(--text-primary)' }}>{config.secure ? 'SSL/TLS' : 'None'}</strong></div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <button className="btn btn-secondary btn-sm" onClick={() => openViewModal(config)} title="View Detail" style={{ padding: '0.5rem' }}>
                  <Eye size={16} />
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => handleSetDefault(config.id)} title="Set Default" style={{ padding: '0.5rem', color: config.isDefault ? 'var(--color-success)' : 'inherit' }}>
                  <Star size={16} fill={config.isDefault ? 'var(--color-success)' : 'none'} />
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(config)} title="Edit Config" style={{ padding: '0.5rem' }}>
                  <Pencil size={16} />
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => handleDeleteConfig(config.id, config.name)} title="Delete Config" style={{ padding: '0.5rem', marginLeft: 'auto' }}>
                  <Trash size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Configuration Modal */}
      {isAddOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Create SMTP Configuration</h3>
              <button className="modal-close-btn" onClick={() => setIsAddOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateConfig}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Configuration Name *</label>
                  <input type="text" className="form-control" placeholder="e.g. Workspace Gmail, Outlook Personal" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                
                <div className="form-row form-row-2">
                  <div className="form-group">
                    <label className="form-label">SMTP Host *</label>
                    <input type="text" className="form-control" placeholder="smtp.gmail.com" value={host} onChange={(e) => setHost(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Port *</label>
                    <input type="number" className="form-control" placeholder="587" value={port} onChange={(e) => setPort(Number(e.target.value))} required />
                  </div>
                </div>

                <div className="form-group">
                  <div className="switch-control">
                    <div className="switch-label-group">
                      <h4>SSL/TLS Encryption</h4>
                      <p>Enable secure connection layer (Required for port 465)</p>
                    </div>
                    <input type="checkbox" className="switch-input" checked={secure} onChange={(e) => setSecure(e.target.checked)} />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Username / Login Email *</label>
                  <input type="text" className="form-control" placeholder="user@gmail.com" value={user} onChange={(e) => setUser(e.target.value)} required />
                </div>

                <div className="form-group">
                  <label className="form-label">Password / App Password *</label>
                  <input type="password" className="form-control" placeholder="••••••••••••••••" value={pass} onChange={(e) => setPass(e.target.value)} required />
                  {host.toLowerCase().includes('gmail') && (
                    <div style={{ background: 'rgba(59, 130, 246, 0.1)', padding: '0.75rem', border: '1px solid rgba(59, 130, 246, 0.2)', borderRadius: '4px', marginTop: '0.5rem', fontSize: '0.8rem' }}>
                      💡 <strong>Gmail users:</strong> Generate a 16-character App Password via Google Account &rarr; Security &rarr; App passwords.
                    </div>
                  )}
                </div>

                <div className="form-row form-row-2">
                  <div className="form-group">
                    <label className="form-label">Sender Email Address *</label>
                    <input type="email" className="form-control" placeholder="user@gmail.com" value={fromEmail} onChange={(e) => setFromEmail(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Sender Display Name</label>
                    <input type="text" className="form-control" placeholder="e.g. Sales Team" value={fromName} onChange={(e) => setFromName(e.target.value)} />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} style={{ width: '16px', height: '16px' }} />
                    <span>Set as Default Configuration</span>
                  </label>
                </div>
              </div>
              
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => handleTestConnection(false)} disabled={formLoading}>
                  Test Connection
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={formLoading}>
                  {formLoading ? <span className="spinner"></span> : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Configuration Modal */}
      {isEditOpen && selectedConfig && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Edit SMTP Configuration</h3>
              <button className="modal-close-btn" onClick={() => setIsEditOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleEditConfig}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Configuration Name *</label>
                  <input type="text" className="form-control" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                
                <div className="form-row form-row-2">
                  <div className="form-group">
                    <label className="form-label">SMTP Host *</label>
                    <input type="text" className="form-control" value={host} onChange={(e) => setHost(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Port *</label>
                    <input type="number" className="form-control" value={port} onChange={(e) => setPort(Number(e.target.value))} required />
                  </div>
                </div>

                <div className="form-group">
                  <div className="switch-control">
                    <div className="switch-label-group">
                      <h4>SSL/TLS Encryption</h4>
                      <p>Enable secure connection layer</p>
                    </div>
                    <input type="checkbox" className="switch-input" checked={secure} onChange={(e) => setSecure(e.target.checked)} />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Username / Login Email *</label>
                  <input type="text" className="form-control" value={user} onChange={(e) => setUser(e.target.value)} required />
                </div>

                <div className="form-group">
                  <label className="form-label">Password / App Password (Leave blank to keep existing) *</label>
                  <input type="password" className="form-control" placeholder="••••••••••••••••" value={pass} onChange={(e) => setPass(e.target.value)} />
                </div>

                <div className="form-row form-row-2">
                  <div className="form-group">
                    <label className="form-label">Sender Email Address *</label>
                    <input type="email" className="form-control" value={fromEmail} onChange={(e) => setFromEmail(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Sender Display Name</label>
                    <input type="text" className="form-control" value={fromName} onChange={(e) => setFromName(e.target.value)} />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} style={{ width: '16px', height: '16px' }} />
                    <span>Set as Default Configuration</span>
                  </label>
                </div>
              </div>
              
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => handleTestConnection(true)} disabled={formLoading}>
                  Test Connection
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setIsEditOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={formLoading}>
                  {formLoading ? <span className="spinner"></span> : 'Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Detail Modal */}
      {isViewOpen && selectedConfig && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>SMTP Detail View: {selectedConfig.name}</h3>
              <button className="modal-close-btn" onClick={() => setIsViewOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Config Name</label>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{selectedConfig.name}</span>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Default Status</label>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600, color: selectedConfig.isDefault ? 'var(--color-success)' : 'inherit' }}>{selectedConfig.isDefault ? 'Yes (Primary Server)' : 'No'}</span>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>SMTP Server Host</label>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{selectedConfig.host}</span>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Server Port</label>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{selectedConfig.port}</span>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Username</label>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{selectedConfig.user}</span>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Password Mask</label>
                  <span style={{ fontSize: '0.9rem', letterSpacing: '3px' }}>••••••••••••</span>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Sender Name</label>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{selectedConfig.fromName || '(Not specified)'}</span>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Sender Email</label>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{selectedConfig.fromEmail}</span>
                </div>
              </div>
              <div style={{ marginTop: '1.25rem', background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Config Created</label>
                <span style={{ fontSize: '0.85rem' }}>{new Date(selectedConfig.createdAt).toLocaleString()}</span>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-primary" onClick={() => { setIsViewOpen(false); openEditModal(selectedConfig); }}>
                Edit Settings
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setIsViewOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
