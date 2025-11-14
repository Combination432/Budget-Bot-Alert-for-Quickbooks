import { useState, useEffect } from 'react';
import axios from 'axios';

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/dashboard/status');
      setData(response.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    if (status === 'ok') return <span className="badge badge-success">✓ On Track</span>;
    if (status === 'warning') return <span className="badge badge-warning">⚠ Warning</span>;
    if (status === 'over') return <span className="badge badge-danger">! Over Budget</span>;
    return null;
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading">Loading dashboard...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container">
        <div className="error">{error}</div>
      </div>
    );
  }

  const { summary, budgets } = data;

  return (
    <div className="container">
      <h1 style={{ marginBottom: '24px' }}>Budget Dashboard</h1>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="card">
          <h3 style={{ fontSize: '14px', color: '#95a5a6', marginBottom: '8px' }}>Total Budgets</h3>
          <p style={{ fontSize: '32px', fontWeight: 'bold' }}>{summary.total}</p>
        </div>
        <div className="card">
          <h3 style={{ fontSize: '14px', color: '#27ae60', marginBottom: '8px' }}>On Track</h3>
          <p style={{ fontSize: '32px', fontWeight: 'bold', color: '#27ae60' }}>{summary.ok}</p>
        </div>
        <div className="card">
          <h3 style={{ fontSize: '14px', color: '#f39c12', marginBottom: '8px' }}>Warning</h3>
          <p style={{ fontSize: '32px', fontWeight: 'bold', color: '#f39c12' }}>{summary.warning}</p>
        </div>
        <div className="card">
          <h3 style={{ fontSize: '14px', color: '#e74c3c', marginBottom: '8px' }}>Over Budget</h3>
          <p style={{ fontSize: '32px', fontWeight: 'bold', color: '#e74c3c' }}>{summary.over}</p>
        </div>
      </div>

      {/* Budgets Table */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2>Budget Status</h2>
          <button onClick={loadData} className="button button-secondary">
            Refresh
          </button>
        </div>

        {budgets.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#95a5a6', padding: '40px' }}>
            No budgets configured yet. <a href="/budgets">Create your first budget</a>
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Budget Name</th>
                <th>Account</th>
                <th>Actual MTD</th>
                <th>Budget</th>
                <th>Utilization</th>
                <th>Month Progress</th>
              </tr>
            </thead>
            <tbody>
              {budgets.map((budget: any) => (
                <tr key={budget.budget.id}>
                  <td>{getStatusBadge(budget.status)}</td>
                  <td><strong>{budget.budget.name}</strong></td>
                  <td>{budget.account_name || budget.budget.qbo_account_id}</td>
                  <td>${budget.actual_amount.toFixed(2)}</td>
                  <td>${budget.budget_amount.toFixed(2)}</td>
                  <td>
                    <strong style={{ color: budget.status === 'over' ? '#e74c3c' : budget.status === 'warning' ? '#f39c12' : '#27ae60' }}>
                      {budget.utilization_pct.toFixed(1)}%
                    </strong>
                  </td>
                  <td>{budget.month_progress_pct.toFixed(0)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
