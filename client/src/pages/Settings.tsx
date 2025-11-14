import { useState, useEffect } from 'react';
import axios from 'axios';

export default function Settings() {
  const [qboStatus, setQboStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadQBOStatus();
  }, []);

  const loadQBOStatus = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/qbo/status');
      setQboStatus(response.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const handleConnectQBO = async () => {
    try {
      const response = await axios.get('/api/qbo/connect');
      window.location.href = response.data.authUri;
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to initiate QuickBooks connection');
    }
  };

  const handleSyncQBO = async () => {
    try {
      setError('');
      setSuccess('');
      await axios.post('/api/qbo/sync');
      setSuccess('QuickBooks data synced successfully!');
      loadQBOStatus();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to sync QuickBooks data');
    }
  };

  const handleDisconnectQBO = async () => {
    if (!confirm('Are you sure you want to disconnect QuickBooks?')) return;

    try {
      setError('');
      setSuccess('');
      await axios.post('/api/qbo/disconnect');
      setSuccess('QuickBooks disconnected successfully');
      loadQBOStatus();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to disconnect QuickBooks');
    }
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading">Loading settings...</div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1 style={{ marginBottom: '24px' }}>Settings</h1>

      {error && <div className="error">{error}</div>}
      {success && <div className="success">{success}</div>}

      {/* QuickBooks Connection */}
      <div className="card">
        <h2 style={{ marginBottom: '16px' }}>QuickBooks Online Connection</h2>

        {qboStatus?.connected ? (
          <div>
            <div style={{ marginBottom: '16px' }}>
              <p style={{ marginBottom: '8px' }}>
                <strong>Status:</strong>{' '}
                <span className="badge badge-success">Connected</span>
              </p>
              <p style={{ marginBottom: '8px' }}>
                <strong>Company:</strong> {qboStatus.companyName}
              </p>
              <p style={{ marginBottom: '8px' }}>
                <strong>Last Synced:</strong>{' '}
                {qboStatus.lastSynced
                  ? new Date(qboStatus.lastSynced).toLocaleString()
                  : 'Never'}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={handleSyncQBO} className="button button-primary">
                Sync Now
              </button>
              <button onClick={handleDisconnectQBO} className="button button-danger">
                Disconnect
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p style={{ marginBottom: '16px', color: '#95a5a6' }}>
              Connect your QuickBooks Online account to start tracking budgets.
            </p>
            <button onClick={handleConnectQBO} className="button button-primary">
              Connect QuickBooks
            </button>
          </div>
        )}
      </div>

      {/* Notification Settings */}
      <div className="card">
        <h2 style={{ marginBottom: '16px' }}>Notification Settings</h2>
        <p style={{ color: '#95a5a6' }}>
          Email and Slack notification settings are configured per budget. Visit the Budgets page
          to configure alert channels for each budget.
        </p>
      </div>

      {/* Instructions */}
      <div className="card">
        <h2 style={{ marginBottom: '16px' }}>Setup Instructions</h2>
        <ol style={{ paddingLeft: '20px', lineHeight: '1.8' }}>
          <li>Connect your QuickBooks Online account using the button above</li>
          <li>Wait for your accounts and classes to sync</li>
          <li>Go to the Budgets page and create your first budget</li>
          <li>Configure alert thresholds and notification channels</li>
          <li>The system will automatically check budgets nightly and send alerts</li>
        </ol>
      </div>

      {/* Environment Info */}
      <div className="card">
        <h2 style={{ marginBottom: '16px' }}>System Information</h2>
        <p style={{ marginBottom: '8px' }}>
          <strong>Version:</strong> 1.0.0
        </p>
        <p style={{ marginBottom: '8px' }}>
          <strong>Nightly Check:</strong> Runs automatically at 2 AM daily
        </p>
      </div>
    </div>
  );
}
