import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { ActiveDashboard } from './components/ActiveDashboard';
import { LoginView } from './views/LoginView';
import { ComposeView } from './views/ComposeView';
import { ReportsView } from './views/ReportsView';
import { ConfigsView } from './views/ConfigsView';

const MainAppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [currentTab, setCurrentTab] = useState('compose');
  const [campaignTrigger, setCampaignTrigger] = useState(0);
  const [reportRefreshTrigger, setReportRefreshTrigger] = useState(0);

  const handleCampaignCreated = () => {
    // Increment trigger to notify ActiveDashboard to pull status immediately
    setCampaignTrigger((prev) => prev + 1);
  };

  const handleReportRefreshNeeded = () => {
    // Trigger report refresh if report view wants silent updates
    setReportRefreshTrigger((prev) => prev + 1);
  };

  if (loading) {
    return (
      <div className="auth-wrapper" style={{ flexDirection: 'column', gap: '1rem' }}>
        <div className="spinner spinner-lg"></div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>Loading secure session...</p>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!user) {
    return <LoginView />;
  }

  return (
    <div className="app-container">
      <Navbar currentTab={currentTab} setCurrentTab={setCurrentTab} />

      <main className="main-content">
        {/* Dynamic Jobs monitoring dashboard always visible at top when active */}
        <ActiveDashboard 
          onCampaignCreatedTrigger={campaignTrigger} 
          onReportRefreshNeeded={handleReportRefreshNeeded} 
        />

        {/* View Routing */}
        {currentTab === 'compose' && (
          <ComposeView 
            onCampaignCreated={handleCampaignCreated} 
            setCurrentTab={setCurrentTab} 
          />
        )}
        
        {currentTab === 'report' && (
          <ReportsView key={reportRefreshTrigger} />
        )}
        
        {currentTab === 'configs' && (
          <ConfigsView />
        )}
      </main>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <MainAppContent />
    </AuthProvider>
  );
};

export default App;
