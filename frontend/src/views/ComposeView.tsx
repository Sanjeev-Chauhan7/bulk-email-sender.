import React, { useState, useEffect, useRef } from 'react';
import { Mail, Upload, FileText, Send, Calendar, Check, HelpCircle, X, Eye } from 'lucide-react';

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
}

interface ContactPreview {
  Email: string;
  FirstName?: string;
  LastName?: string;
  Company?: string;
  [key: string]: any;
}

interface ComposeViewProps {
  onCampaignCreated: () => void;
  setCurrentTab: (tab: string) => void;
}

export const ComposeView: React.FC<ComposeViewProps> = ({ onCampaignCreated, setCurrentTab }) => {
  // SMTP Config states
  const [smtpConfigs, setSmtpConfigs] = useState<SMTPConfig[]>([]);
  const [selectedConfigId, setSelectedConfigId] = useState<string>('');
  const [smtpLoading, setSmtpLoading] = useState(true);

  // Campaign parameters
  const [subject, setSubject] = useState('');
  const [delay, setDelay] = useState(20);

  // File Upload states
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [excelStatusMsg, setExcelStatusMsg] = useState('');
  const [excelTotalContacts, setExcelTotalContacts] = useState(0);
  const [excelPreviewContacts, setExcelPreviewContacts] = useState<ContactPreview[]>([]);
  const [excelParsing, setExcelParsing] = useState(false);

  // HTML Template File
  const [htmlTemplateFile, setHtmlTemplateFile] = useState<File | null>(null);
  const [htmlTemplateMsg, setHtmlTemplateMsg] = useState('');

  // Range selections
  const [rangeMode, setRangeMode] = useState<'all' | 'first' | 'range'>('all');
  const [firstN, setFirstN] = useState<string>('50');
  const [rangeFrom, setRangeFrom] = useState<string>('1');
  const [rangeTo, setRangeTo] = useState<string>('1');

  // Batching parameters
  const [useBatch, setUseBatch] = useState(false);
  const [batchSize, setBatchSize] = useState(20);
  const [batchDelay, setBatchDelay] = useState(60);
  const [emailDelay, setEmailDelay] = useState(45);

  // Scheduling parameters
  const [scheduleEmail, setScheduleEmail] = useState(false);
  const [scheduledTime, setScheduledTime] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyBrowser, setNotifyBrowser] = useState(false);

  // UI elements
  const [alert, setAlert] = useState<{ type: 'success' | 'danger' | 'info'; message: string } | null>(null);
  const [submitLoading, setSubmitLoading] = useState(false);
  
  // Preview Modal
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewSubjectText, setPreviewSubjectText] = useState('');
  const [previewContentText, setPreviewContentText] = useState('');
  const [previewInfoText, setPreviewInfoText] = useState('');

  // Success Modal Details
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [successDetails, setSuccessDetails] = useState<{ title: string; message: string; details: string }>({
    title: '',
    message: '',
    details: ''
  });

  // Refs for Quill Editor
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const quillInstanceRef = useRef<any>(null);

  // Fetch configs on load
  const loadConfigs = async () => {
    try {
      const res = await fetch('/config/smtp');
      const data = await res.json();
      if (data.success) {
        const list = data.userConfigs || [];
        setSmtpConfigs(list);
        
        // Auto select default
        const def = list.find((c: SMTPConfig) => c.isDefault);
        if (def) {
          setSelectedConfigId(def.id);
        } else if (list.length > 0) {
          setSelectedConfigId(list[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSmtpLoading(false);
    }
  };

  useEffect(() => {
    loadConfigs();
  }, []);

  // Initialize Quill Editor
  useEffect(() => {
    if (editorContainerRef.current && !quillInstanceRef.current) {
      const Quill = (window as any).Quill;
      if (Quill) {
        quillInstanceRef.current = new Quill(editorContainerRef.current, {
          theme: 'snow',
          placeholder: 'Write your email content here... Use {{FirstName}}, {{Company}} for personalization. You can resize images by dragging the corners!',
          modules: {
            toolbar: [
              [{ header: [1, 2, 3, false] }],
              ['bold', 'italic', 'underline', 'strike'],
              [{ color: [] }, { background: [] }],
              [{ list: 'ordered' }, { list: 'bullet' }],
              [{ align: [] }],
              ['link', 'image'],
              ['clean'],
            ],
            imageResize: {
              displayStyles: {
                backgroundColor: 'black',
                border: 'none',
                color: 'white',
              },
              modules: ['Resize', 'DisplaySize', 'Toolbar'],
            },
          },
        });
      }
    }
  }, []);

  // Trigger browser alerts
  const triggerAlert = (type: 'success' | 'danger' | 'info', message: string) => {
    setAlert({ type, message });
    setTimeout(() => {
      setAlert(null);
    }, 6000);
  };

  // Handle excel parser
  const handleExcelChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files ? e.target.files[0] : null;
    if (!file) return;

    setExcelFile(file);
    setExcelParsing(true);
    triggerAlert('info', `📄 Selected spreadsheet "${file.name}". Parsing...`);

    const formData = new FormData();
    formData.append('excelFile', file);

    try {
      const res = await fetch('/parse-excel', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setExcelTotalContacts(data.totalCount);
        setExcelPreviewContacts(data.contacts || []);
        setRangeTo(String(data.totalCount));
        
        setExcelStatusMsg(`Found ${data.totalCount} contacts in file.`);
        triggerAlert('success', `✅ Spreadsheet parsed successfully. Found ${data.totalCount} contacts.`);
      } else {
        setExcelFile(null);
        setExcelStatusMsg('');
        triggerAlert('danger', data.message || 'Failed to parse spreadsheet.');
      }
    } catch (err) {
      setExcelFile(null);
      setExcelStatusMsg('');
      triggerAlert('danger', 'Error connecting to spreadsheet parser endpoint.');
    } finally {
      setExcelParsing(false);
    }
  };

  // Remove selected excel
  const clearExcelFile = () => {
    setExcelFile(null);
    setExcelStatusMsg('');
    setExcelTotalContacts(0);
    setExcelPreviewContacts([]);
    setRangeMode('all');
  };

  // Handle template file change
  const handleTemplateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files ? e.target.files[0] : null;
    if (file) {
      setHtmlTemplateFile(file);
      setHtmlTemplateMsg(`📄 Template: ${file.name}`);
      triggerAlert('info', `HTML template loaded. Editor text is now optional.`);
    } else {
      setHtmlTemplateFile(null);
      setHtmlTemplateMsg('');
    }
  };

  const clearTemplateFile = () => {
    setHtmlTemplateFile(null);
    setHtmlTemplateMsg('');
  };

  // Helpers for merging placeholders
  const insertPlaceholder = (ph: string) => {
    if (quillInstanceRef.current) {
      const range = quillInstanceRef.current.getSelection(true);
      quillInstanceRef.current.insertText(range.index, `{{${ph}}}`);
      quillInstanceRef.current.setSelection(range.index + ph.length + 4);
    }
  };

  // Range preview details calculation
  const getSelectedEmailRange = () => {
    const total = excelTotalContacts;
    if (rangeMode === 'all') {
      return { start: 0, count: total };
    } else if (rangeMode === 'first') {
      const count = Math.min(Number(firstN) || 0, total);
      return { start: 0, count };
    } else {
      const fromVal = Math.max(1, Math.min(Number(rangeFrom) || 1, total));
      const toVal = Math.max(fromVal, Math.min(Number(rangeTo) || total, total));
      return {
        start: fromVal - 1,
        count: toVal - fromVal + 1
      };
    }
  };

  // Preview Merge Tag outputs
  const handlePreview = () => {
    if (!quillInstanceRef.current) return;

    const htmlContent = quillInstanceRef.current.root.innerHTML;
    
    // Mock or real values
    let sample: Record<string, string> = {
      FirstName: 'John',
      LastName: 'Doe',
      Company: 'Venture Capital Corp',
      Email: 'john.doe@example.com'
    };

    if (excelPreviewContacts.length > 0) {
      sample = { ...excelPreviewContacts[0] };
    }

    let pSub = subject;
    let pBody = htmlContent;

    // Run merge replacement
    Object.keys(sample).forEach((key) => {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      pSub = pSub.replace(regex, sample[key] || '');
      pBody = pBody.replace(regex, sample[key] || '');
    });

    setPreviewSubjectText(pSub || '(No Subject)');
    setPreviewContentText(pBody);
    setPreviewInfoText(
      excelPreviewContacts.length > 0
        ? `📄 Preview using first spreadsheet recipient: <strong>${sample.Email}</strong>`
        : `⚠️ Preview using dummy tag fields. Upload your spreadsheet to see real values.`
    );
    setIsPreviewOpen(true);
  };

  // Form submission dispatcher
  const handleSubmitCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBoundary(null);

    // Form validations
    if (!selectedConfigId) {
      triggerAlert('danger', '❌ Please select an SMTP configuration first.');
      return;
    }
    if (!subject.trim()) {
      triggerAlert('danger', '❌ Email subject line is required.');
      return;
    }
    if (!excelFile) {
      triggerAlert('danger', '❌ Recipient spreadsheet file is required.');
      return;
    }

    const htmlContent = quillInstanceRef.current?.root.innerHTML || '';
    const hasHtmlTemplate = htmlTemplateFile !== null;

    if (!hasHtmlTemplate && (!htmlContent || htmlContent.trim() === '' || htmlContent === '<p><br></p>')) {
      triggerAlert('danger', '❌ Please enter email body content or upload an HTML template.');
      return;
    }

    const selectedConfig = smtpConfigs.find((c) => c.id === selectedConfigId);
    if (!selectedConfig) {
      triggerAlert('danger', '❌ Active SMTP profile not found.');
      return;
    }

    setSubmitLoading(true);

    const formData = new FormData();
    formData.set('configId', selectedConfigId);
    formData.set('smtpHost', selectedConfig.host);
    formData.set('smtpPort', selectedConfig.port.toString());
    formData.set('smtpSecure', selectedConfig.secure ? 'on' : 'off');
    formData.set('smtpUser', selectedConfig.user);
    formData.set('fromEmail', selectedConfig.fromEmail);
    formData.set('fromName', selectedConfig.fromName || '');
    
    formData.set('subject', subject.trim());
    formData.set('htmlContent', htmlContent);
    formData.set('delay', String(delay));

    // Batch settings mapping
    formData.set('useBatch', useBatch ? 'on' : 'off');
    if (useBatch) {
      formData.set('batchSize', String(batchSize));
      formData.set('batchDelay', String(batchDelay));
      formData.set('emailDelay', String(emailDelay));
    }

    // Schedule parameters mapping
    if (scheduleEmail) {
      if (!scheduledTime) {
        triggerAlert('danger', '❌ Please choose a date and time for scheduling.');
        setSubmitLoading(false);
        return;
      }
      
      const localTimeObj = new Date(scheduledTime);
      const now = new Date();
      if (localTimeObj <= now) {
        triggerAlert('danger', '❌ Scheduled delivery time must be in the future.');
        setSubmitLoading(false);
        return;
      }

      // Convert local date time to UTC format for backend
      formData.set('scheduleEmail', 'on');
      formData.set('scheduledTime', localTimeObj.toISOString());
      if (notifyEmail) formData.set('notifyEmail', notifyEmail);
      if (notifyBrowser) formData.set('notifyBrowser', 'on');
    }

    // Slice start and count
    const rangeData = getSelectedEmailRange();
    formData.set('emailRangeStart', String(rangeData.start));
    formData.set('emailRangeCount', String(rangeData.count));

    // Files
    formData.set('excelFile', excelFile);
    if (htmlTemplateFile) {
      formData.set('htmlTemplate', htmlTemplateFile);
    }

    try {
      const res = await fetch('/send', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      
      if (data.success) {
        // Trigger activity logging for dashboard
        let title = '';
        let message = '';
        let details = '';

        const actTime = new Date().toISOString();

        if (data.scheduledMode) {
          title = '📅 Campaign Scheduled!';
          message = `Your email campaign targeting ${data.contactCount} contacts has been scheduled.`;
          details = `Delivery Time: ${new Date(data.scheduledTime).toLocaleString()}<br />
                     Settings: ${data.batchMode ? 'Batch Mode' : 'Instant Send'}<br />
                     Sender Profile: ${selectedConfig.name}<br />
                     Job ID: ${data.jobId}`;
                     
          // Store session activity
          const stored = sessionStorage.getItem('recentActivity');
          const list = stored ? JSON.parse(stored) : [];
          list.unshift({
            timestamp: actTime,
            type: 'scheduled',
            message: `Scheduled ${data.contactCount} emails for ${new Date(data.scheduledTime).toLocaleString()}`
          });
          sessionStorage.setItem('recentActivity', JSON.stringify(list));
        } else if (data.batchMode) {
          title = '⚡ Batch Processing Started!';
          message = `Dispatching ${data.contactCount} emails in batched cycles.`;
          details = `Batch Size: ${batchSize} emails<br />
                     Delay Between Batches: ${batchDelay} minutes<br />
                     Individual Email Delay: ${emailDelay} seconds<br />
                     Sender Profile: ${selectedConfig.name}<br />
                     Job ID: ${data.jobId}`;
                     
          const stored = sessionStorage.getItem('recentActivity');
          const list = stored ? JSON.parse(stored) : [];
          list.unshift({
            timestamp: actTime,
            type: 'started',
            message: `Started batch job for ${data.contactCount} emails`
          });
          sessionStorage.setItem('recentActivity', JSON.stringify(list));
        } else {
          title = '🚀 Email Sending Dispatched!';
          message = `Instant transmission started for ${data.contactCount} contacts.`;
          details = `Sender Profile: ${selectedConfig.name}`;
          
          const stored = sessionStorage.getItem('recentActivity');
          const list = stored ? JSON.parse(stored) : [];
          list.unshift({
            timestamp: actTime,
            type: 'started',
            message: `Started instant sending to ${data.contactCount} contacts`
          });
          sessionStorage.setItem('recentActivity', JSON.stringify(list));
        }

        // Trigger custom global events for Navbar or ActiveDashboard updates
        window.dispatchEvent(new Event('activity-added'));

        setSuccessDetails({ title, message, details });
        setIsSuccessModalOpen(true);
        onCampaignCreated(); // reload polling state

        // Reset composer states
        setSubject('');
        setExcelFile(null);
        setExcelStatusMsg('');
        setExcelTotalContacts(0);
        setExcelPreviewContacts([]);
        setHtmlTemplateFile(null);
        setHtmlTemplateMsg('');
        setUseBatch(false);
        setScheduleEmail(false);
        if (quillInstanceRef.current) {
          quillInstanceRef.current.root.innerHTML = '';
        }
      } else {
        triggerAlert('danger', `❌ Dispatch error: ${data.message}`);
      }
    } catch (error: any) {
      triggerAlert('danger', `❌ Connection failure: ${error.message}`);
    } finally {
      setSubmitLoading(false);
    }
  };

  const setErrorBoundary = (msg: string | null) => {
    if (msg) triggerAlert('danger', msg);
  };

  // Calculations for batching explanation text
  const getBatchExplanation = () => {
    const range = getSelectedEmailRange();
    const count = range.count || 100;
    const totalBatches = Math.ceil(count / batchSize);
    const totalHours = (totalBatches * batchDelay) / 60;
    return `Will send ${count} emails in ${totalBatches} batches of ${batchSize}. Delay: ${emailDelay}s between each email, waiting ${batchDelay} minutes between batches. Total time: ~${totalHours.toFixed(1)} hours.`;
  };

  return (
    <div className="compose-view">
      <form onSubmit={handleSubmitCampaign}>
        <div className="dashboard-grid">
          
          {/* SMTP AND FILE SETTINGS LEFT COLUMN */}
          <div>
            
            {/* SMTP PROFILE SELECTION */}
            <div className="glass-card">
              <div className="glass-card-header">
                <h4 className="glass-card-title"><Mail size={18} /> Sender SMTP Profile</h4>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCurrentTab('configs')}>
                  Manage Servers
                </button>
              </div>

              {smtpLoading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0' }}>
                  <span className="spinner"></span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Loading profiles...</span>
                </div>
              ) : smtpConfigs.length === 0 ? (
                <div style={{ padding: '0.5rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: 'var(--radius-sm)', color: '#fca5a5', fontSize: '0.85rem' }}>
                  ⚠️ No SMTP profiles configured. Please create an SMTP configuration in the <strong>My Configs</strong> page before sending emails.
                </div>
              ) : (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Select SMTP Host</label>
                  <select
                    className="form-control"
                    value={selectedConfigId}
                    onChange={(e) => setSelectedConfigId(e.target.value)}
                    style={{ background: 'var(--bg-tertiary)' }}
                  >
                    {smtpConfigs.map((cfg) => (
                      <option key={cfg.id} value={cfg.id}>
                        {cfg.name} ({cfg.host}:{cfg.port} • {cfg.fromEmail})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* RECIPIENTS FILE UPLOADER */}
            <div className="glass-card">
              <div className="glass-card-header">
                <h4 className="glass-card-title"><Upload size={18} /> Recipient Spreadsheet</h4>
              </div>

              {!excelFile ? (
                <label className="file-upload-zone">
                  <Upload size={32} className="file-upload-icon" />
                  <div>
                    <strong style={{ display: 'block', marginBottom: '0.2rem' }}>Upload Excel file</strong>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Requires columns: <code>Email</code> (Mandatory), <code>FirstName</code>, <code>LastName</code></span>
                  </div>
                  <input type="file" accept=".xlsx,.xls,.csv" className="file-input-hidden" onChange={handleExcelChange} disabled={excelParsing} />
                </label>
              ) : (
                <div>
                  <div className="file-info-badge">
                    <div className="file-info-details">
                      <FileText size={20} color="var(--color-success)" />
                      <div>
                        <div className="file-info-name">{excelFile.name}</div>
                        <div className="file-info-size">{(excelFile.size / 1024).toFixed(1)} KB</div>
                      </div>
                    </div>
                    <button type="button" className="config-icon-btn delete" onClick={clearExcelFile} title="Remove spreadsheet">
                      <X size={18} />
                    </button>
                  </div>
                  
                  {excelStatusMsg && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--color-success)', marginTop: '0.5rem', fontWeight: 600 }}>
                      {excelStatusMsg}
                    </div>
                  )}

                  {/* Range select options */}
                  <div style={{ marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-color)' }}>
                    <div className="form-group">
                      <label className="form-label">Send Range Selection</label>
                      <select className="form-control" value={rangeMode} onChange={(e) => setRangeMode(e.target.value as any)}>
                        <option value="all">Send to all contacts</option>
                        <option value="first">Send to first N contacts</option>
                        <option value="range">Send to specific range (From row - To row)</option>
                      </select>
                    </div>

                    {rangeMode === 'first' && (
                      <div className="form-group">
                        <label className="form-label">Send to first (N):</label>
                        <input type="number" className="form-control" min={1} max={excelTotalContacts} value={firstN} onChange={(e) => setFirstN(e.target.value)} />
                      </div>
                    )}

                    {rangeMode === 'range' && (
                      <div className="form-row form-row-2">
                        <div className="form-group">
                          <label className="form-label">From Contact Row #</label>
                          <input type="number" className="form-control" min={1} max={excelTotalContacts} value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label className="form-label">To Contact Row #</label>
                          <input type="number" className="form-control" min={1} max={excelTotalContacts} value={rangeTo} onChange={(e) => setRangeTo(e.target.value)} />
                        </div>
                      </div>
                    )}

                    <div style={{ padding: '0.75rem', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.8rem' }}>
                      <strong>Email Selection Preview:</strong> Sending to {getSelectedEmailRange().count} of {excelTotalContacts} contacts.
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* PARSED CONTACT PREVIEW GRID */}
            {excelPreviewContacts.length > 0 && (
              <div className="glass-card" style={{ padding: '1.25rem' }}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>Parsed Recipients Preview (First 5 Rows)</h4>
                <div className="preview-table-container">
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th>Email</th>
                        <th>First Name</th>
                        <th>Company</th>
                      </tr>
                    </thead>
                    <tbody>
                      {excelPreviewContacts.map((contact, idx) => (
                        <tr key={idx}>
                          <td>{contact.Email}</td>
                          <td>{contact.FirstName || '-'}</td>
                          <td>{contact.Company || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* EMAIL COMPOSER RIGHT COLUMN */}
          <div>
            
            {/* SUBJECT AND OPTIONAL TEMPLATES */}
            <div className="glass-card">
              <div className="glass-card-header">
                <h4 className="glass-card-title"><Send size={18} /> Compose Campaign</h4>
              </div>

              <div className="form-group">
                <label className="form-label">Email Subject Line *</label>
                <input type="text" className="form-control" placeholder="e.g. Special Offer for {{Company}}" value={subject} onChange={(e) => setSubject(e.target.value)} required />
              </div>

              {/* Template selector */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">HTML Template Code File (Optional)</label>
                {!htmlTemplateFile ? (
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={14} /> Upload Custom HTML Template
                    <input type="file" accept=".html,.txt" className="file-input-hidden" onChange={handleTemplateChange} />
                  </label>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem', background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.2)', borderRadius: '4px' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{htmlTemplateMsg}</span>
                    <button type="button" className="config-icon-btn delete" onClick={clearTemplateFile} title="Remove template file">
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* COMPOSER BODY EDITOR */}
            <div className="glass-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h4 className="form-label" style={{ marginBottom: 0 }}>Design Email Body</h4>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handlePreview}>
                    <Eye size={14} /> Preview Email
                  </button>
                </div>
              </div>

              <div className="editor-help-text">
                Insert tag values:
                <span className="placeholder-pill" onClick={() => insertPlaceholder('FirstName')}>{"{{FirstName}}"}</span>
                <span className="placeholder-pill" onClick={() => insertPlaceholder('LastName')}>{"{{LastName}}"}</span>
                <span className="placeholder-pill" onClick={() => insertPlaceholder('Company')}>{"{{Company}}"}</span>
                <span className="placeholder-pill" onClick={() => insertPlaceholder('Email')}>{"{{Email}}"}</span>
              </div>

              <div className="editor-container-wrapper">
                <div ref={editorContainerRef} id="editor" />
              </div>

              <div className="form-row form-row-2">
                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <span>Throttle Delay (seconds)</span>
                    <span title="Delay between sending consecutive emails inside a batch" style={{ cursor: 'help' }}><HelpCircle size={12} /></span>
                  </label>
                  <input type="number" className="form-control" min={0} value={delay} onChange={(e) => setDelay(Number(e.target.value))} />
                </div>
              </div>
            </div>
            
            {/* DELIVERY SCHEDULING SETTINGS */}
            <div className="glass-card">
              {/* Batch Toggle */}
              <div className="switch-control">
                <div className="switch-label-group">
                  <h4>Use Batch Processing</h4>
                  <p>Send in batches to respect provider SMTP hourly delivery limits</p>
                </div>
                <input type="checkbox" className="switch-input" checked={useBatch} onChange={(e) => setUseBatch(e.target.checked)} />
              </div>

              {useBatch && (
                <div className="settings-panel">
                  <div className="form-row form-row-3">
                    <div className="form-group">
                      <label className="form-label">Batch Size (emails)</label>
                      <input type="number" className="form-control" min={1} value={batchSize} onChange={(e) => setBatchSize(Number(e.target.value))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Batch Delay (min)</label>
                      <input type="number" className="form-control" min={1} value={batchDelay} onChange={(e) => setBatchDelay(Number(e.target.value))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Email Throttle (sec)</label>
                      <input type="number" className="form-control" min={1} value={emailDelay} onChange={(e) => setEmailDelay(Number(e.target.value))} />
                    </div>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-primary)', fontWeight: 500 }}>
                    {getBatchExplanation()}
                  </div>
                </div>
              )}

              {/* Scheduler Toggle */}
              <div className="switch-control" style={{ marginBottom: 0 }}>
                <div className="switch-label-group">
                  <h4>Schedule Delivery Date</h4>
                  <p>Queue and schedule campaign delivery for a later time</p>
                </div>
                <input type="checkbox" className="switch-input" checked={scheduleEmail} onChange={(e) => setScheduleEmail(e.target.checked)} />
              </div>

              {scheduleEmail && (
                <div className="settings-panel" style={{ marginTop: '1rem', marginBottom: 0 }}>
                  <div className="form-group">
                    <label className="form-label">Delivery Date & Time *</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                      required={scheduleEmail}
                    />
                  </div>

                  <div className="form-row form-row-2">
                    <div className="form-group">
                      <label className="form-label">Notification Email Address</label>
                      <input type="email" className="form-control" placeholder="admin@example.com" value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} />
                    </div>
                    <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '0.75rem' }}>
                      <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', margin: 0 }}>
                        <input type="checkbox" checked={notifyBrowser} onChange={(e) => setNotifyBrowser(e.target.checked)} style={{ width: '16px', height: '16px' }} />
                        <span>Send Browser Notification</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* SEND BUTTON */}
            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '1rem' }} disabled={submitLoading || smtpConfigs.length === 0}>
              {submitLoading ? (
                <span className="spinner"></span>
              ) : scheduleEmail ? (
                <>
                  <Calendar size={18} /> Schedule Campaign Delivery
                </>
              ) : (
                <>
                  <Send size={18} /> Start Sending Emails
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Interactive Email Preview Modal */}
      {isPreviewOpen && (
        <div className="modal-overlay">
          <div className="modal-content wide">
            <div className="modal-header">
              <h3>Campaign Sample Preview</h3>
              <button className="modal-close-btn" onClick={() => setIsPreviewOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ background: '#f8fafc', color: '#1e293b' }}>
              <div dangerouslySetInnerHTML={{ __html: previewInfoText }} style={{ color: 'var(--text-secondary)', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.75rem', marginBottom: '1.25rem' }} />
              
              <div style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem', marginBottom: '1rem' }}>
                <span style={{ fontWeight: 'bold', color: '#64748b', fontSize: '0.8rem', textTransform: 'uppercase' }}>Subject:</span>
                <span style={{ marginLeft: '0.5rem', fontWeight: 600, fontSize: '1rem' }}>{previewSubjectText}</span>
              </div>
              
              <div 
                style={{ 
                  background: '#fff', 
                  border: '1px solid #e2e8f0', 
                  borderRadius: '4px', 
                  padding: '1.5rem', 
                  minHeight: '250px',
                  overflowY: 'auto'
                }} 
                dangerouslySetInnerHTML={{ __html: previewContentText }} 
              />
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setIsPreviewOpen(false)}>
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {isSuccessModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header" style={{ background: 'var(--color-success)', color: '#fff' }}>
              <h3>{successDetails.title}</h3>
              <button className="modal-close-btn" onClick={() => setIsSuccessModalOpen(false)} style={{ color: '#fff' }}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              <Check size={64} style={{ color: 'var(--color-success)', margin: '1rem auto' }} />
              <p style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1.5rem' }}>{successDetails.message}</p>
              
              {successDetails.details && (
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '1rem', textAlign: 'left', fontSize: '0.85rem' }} dangerouslySetInnerHTML={{ __html: successDetails.details }} />
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setIsSuccessModalOpen(false)}>
                Stay Here
              </button>
              <button className="btn btn-primary" onClick={() => { setIsSuccessModalOpen(false); setCurrentTab('report'); }}>
                View Campaign Reports
              </button>
            </div>
          </div>
        </div>
      )}

      {alert && (
        <div className={`alert-banner ${alert.type}`} style={{ position: 'fixed', top: '20px', right: '20px', zIndex: 99999, minWidth: '320px', boxShadow: 'var(--shadow-lg)' }}>
          <span>{alert.message}</span>
        </div>
      )}
    </div>
  );
};
