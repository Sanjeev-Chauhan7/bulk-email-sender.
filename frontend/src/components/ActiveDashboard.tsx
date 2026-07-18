import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, X, RefreshCw, Calendar, Clock, Activity } from 'lucide-react';

interface ActiveDashboardProps {
  onCampaignCreatedTrigger?: number; // state counter to trigger immediate refresh
  onReportRefreshNeeded?: () => void;
}

export interface ActivityLog {
  timestamp: string;
  type: string;
  message: string;
}

export const ActiveDashboard: React.FC<ActiveDashboardProps> = ({ onCampaignCreatedTrigger = 0, onReportRefreshNeeded }) => {
  const [hasJobs, setHasJobs] = useState(false);
  const [batchData, setBatchData] = useState<any>(null);
  const [scheduledJobs, setScheduledJobs] = useState<any[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [pollInterval, setPollInterval] = useState(30000);
  const [countdown, setCountdown] = useState<number | null>(null);
  
  const pollingTimerRef = useRef<any>(null);
  const countdownTimerRef = useRef<any>(null);

  // Load activities from sessionStorage
  const loadActivities = () => {
    try {
      const stored = sessionStorage.getItem('recentActivity');
      if (stored) {
        setActivities(JSON.parse(stored).slice(0, 10));
      } else {
        setActivities([]);
      }
    } catch (e) {
      console.error('Error reading sessionStorage:', e);
    }
  };

  // Add activity helper
  const addActivity = (type: string, message: string) => {
    try {
      const stored = sessionStorage.getItem('recentActivity');
      const list = stored ? JSON.parse(stored) : [];
      list.unshift({
        timestamp: new Date().toISOString(),
        type,
        message
      });
      const truncated = list.slice(0, 20);
      sessionStorage.setItem('recentActivity', JSON.stringify(truncated));
      setActivities(truncated.slice(0, 10));
    } catch (e) {
      console.error('Error saving activity:', e);
    }
  };

  // Fetch complete dashboard details
  const fetchDashboardData = async () => {
    try {
      const res = await fetch('/dashboard/data');
      const result = await res.json();
      if (result.success && result.data) {
        const { batch, scheduledJobs: sched } = result.data;
        setBatchData(batch);
        setScheduledJobs(sched || []);
        
        // Handle countdown for next batch time
        if (batch && batch.currentJob && batch.currentJob.nextBatchTime && batch.currentJob.status !== 'Paused') {
          const nextTime = new Date(batch.currentJob.nextBatchTime).getTime();
          const now = new Date().getTime();
          const diffSeconds = Math.max(0, Math.floor((nextTime - now) / 1000));
          setCountdown(diffSeconds);
        } else {
          setCountdown(null);
        }
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
  };

  // Perform a status check and adaptive polling updates
  const checkStatus = async () => {
    try {
      const res = await fetch('/dashboard/poll-status');
      const result = await res.json();
      
      if (result.success && result.data) {
        const { pollInterval: newInterval, hasActiveBatch, hasScheduledJobs, hasRunningScheduledJobs } = result.data;
        
        const active = hasActiveBatch || (scheduledJobs && scheduledJobs.length > 0) || hasScheduledJobs;
        setHasJobs(active);
        setPollInterval(newInterval || 30000);

        if (active) {
          await fetchDashboardData();
          
          // Trigger report refresh if batches or scheduled jobs are running
          if ((hasActiveBatch || hasRunningScheduledJobs) && onReportRefreshNeeded) {
            onReportRefreshNeeded();
          }
        }
      }
    } catch (error) {
      console.error('Error checking system status:', error);
      setPollInterval(60000); // fallback on error
    }
  };

  // Watch trigger counter (immediate refresh when campaign sent)
  useEffect(() => {
    checkStatus();
  }, [onCampaignCreatedTrigger]);

  // Main polling scheduler
  useEffect(() => {
    checkStatus();
    
    if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
    
    pollingTimerRef.current = setInterval(() => {
      checkStatus();
    }, pollInterval);

    return () => {
      if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
    };
  }, [pollInterval]);

  // Countdown timer for next batch interval
  useEffect(() => {
    if (countdown === null) {
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
      return;
    }

    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    
    countdownTimerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(countdownTimerRef.current!);
          checkStatus(); // refresh when countdown reaches 0
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    };
  }, [countdown]);

  // Initial load
  useEffect(() => {
    loadActivities();
    
    // Listen for custom dispatch events if any view triggers updates
    const handleActivityAdded = () => {
      loadActivities();
    };
    window.addEventListener('activity-added', handleActivityAdded);
    return () => window.removeEventListener('activity-added', handleActivityAdded);
  }, []);

  // Controls actions
  const handlePauseBatch = async () => {
    try {
      const res = await fetch('/batch-pause', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        addActivity('paused', '⏸️ Batch job paused manually');
        checkStatus();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleResumeBatch = async () => {
    try {
      const res = await fetch('/batch-resume', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        addActivity('resumed', '▶️ Batch job resumed manually');
        checkStatus();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCancelBatch = async () => {
    if (!window.confirm('Are you sure you want to cancel the current batch job?')) return;
    try {
      const res = await fetch('/batch-cancel', { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        addActivity('cancelled', '❌ Batch job cancelled');
        checkStatus();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCancelSchedule = async (id: string, subject: string) => {
    if (!window.confirm(`Cancel scheduled campaign: "${subject}"?`)) return;
    try {
      const res = await fetch(`/scheduled-jobs/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        addActivity('cancelled', `❌ Scheduled job "${subject}" cancelled`);
        checkStatus();
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (!hasJobs && activities.length === 0) return null;

  return (
    <div className="glass-card" style={{ borderLeft: '4px solid var(--color-primary)' }}>
      <div className="glass-card-header">
        <h3 className="glass-card-title">
          <Activity size={20} className="spinner" style={{ animationDuration: '3s' }} />
          <span>Active Jobs Dashboard</span>
        </h3>
        <button className="config-icon-btn" onClick={() => checkStatus()} title="Force Refresh">
          <RefreshCw size={16} />
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '2rem' }}>
        {hasJobs && (
          <div className="form-row form-row-2" style={{ gap: '2rem' }}>
            {/* Active Batch */}
            <div>
              <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Clock size={16} /> Active Batch Jobs
              </h4>
              {batchData && batchData.isRunning && batchData.currentJob ? (
                <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Job ID: <code>{batchData.currentJob.id.slice(0, 8)}...</code></span>
                    <span className={`badge-default`} style={{ background: batchData.currentJob.status === 'Paused' ? 'var(--color-warning)' : 'var(--color-primary)' }}>
                      {batchData.currentJob.status}
                    </span>
                  </div>
                  
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                    Sent: <strong>{batchData.currentJob.emailsSent + batchData.currentJob.emailsFailed}</strong> / {batchData.currentJob.totalContacts} contacts
                    <br />
                    Batches: <strong>{batchData.currentJob.currentBatch}</strong> / {batchData.currentJob.totalBatches} (Size: {batchData.currentJob.config.batchSize})
                  </div>

                  <div className="progress-track">
                    <div 
                      className="progress-bar-fill" 
                      style={{ 
                        width: `${Math.min(100, Math.max(0, ((batchData.currentJob.emailsSent + batchData.currentJob.emailsFailed) / batchData.currentJob.totalContacts) * 100))}%` 
                      }}
                    >
                      {((batchData.currentJob.emailsSent + batchData.currentJob.emailsFailed) / batchData.currentJob.totalContacts * 100).toFixed(1)}%
                    </div>
                  </div>

                  {countdown !== null && countdown > 0 && (
                    <div style={{ background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.2)', padding: '0.5rem', borderRadius: '4px', marginTop: '0.5rem', fontSize: '0.8rem', color: '#fef3c7', textAlign: 'center' }}>
                      ⏱️ Next Batch In: <strong>{Math.floor(countdown / 60)}m {countdown % 60}s</strong>
                    </div>
                  )}

                  <div className="dashboard-controls">
                    {batchData.currentJob.status === 'Paused' ? (
                      <button className="btn btn-success btn-sm" onClick={handleResumeBatch}>
                        <Play size={14} /> Resume
                      </button>
                    ) : (
                      <button className="btn btn-secondary btn-sm" onClick={handlePauseBatch}>
                        <Pause size={14} /> Pause
                      </button>
                    )}
                    <button className="btn btn-danger btn-sm" onClick={handleCancelBatch}>
                      <X size={14} /> Cancel Job
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', padding: '1rem', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                  No active batch job currently executing.
                </div>
              )}
            </div>

            {/* Upcoming Schedules */}
            <div>
              <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Calendar size={16} /> Upcoming Scheduled Jobs
              </h4>
              {scheduledJobs.length > 0 ? (
                <div className="list-group-simple">
                  {scheduledJobs.map((job) => (
                    <div key={job.id} className="list-group-item-simple">
                      <div>
                        <strong style={{ display: 'block', fontSize: '0.9rem' }}>{job.subject || 'Campaign'}</strong>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          Contacts: {job.contactCount || job.emailJob?.contacts?.length || 0} • {job.useBatch ? 'Batch' : 'Normal'}
                        </span>
                        <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--color-primary)', marginTop: '0.2rem' }}>
                          Scheduled: {new Date(job.scheduledTime).toLocaleString()}
                        </span>
                      </div>
                      <button 
                        className="config-icon-btn delete" 
                        onClick={() => handleCancelSchedule(job.id, job.subject)} 
                        title="Cancel Scheduled Job"
                        disabled={job.status === 'running'}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', padding: '1rem', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                  No upcoming scheduled campaigns.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Activity Timeline */}
        {activities.length > 0 && (
          <div>
            <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Activity size={16} /> Live Progress Activity Log
            </h4>
            <div className="timeline-scroller">
              {activities.map((act, index) => (
                <div key={index} className={`timeline-entry ${act.type === 'completed' || act.type === 'resumed' ? 'success' : act.type === 'cancelled' ? 'danger' : ''}`}>
                  <span className="timeline-time">{new Date(act.timestamp).toLocaleTimeString()}</span>
                  <span>{act.message}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
