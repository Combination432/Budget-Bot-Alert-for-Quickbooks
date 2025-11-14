import { useState, useEffect } from 'react';
import axios from 'axios';

export default function Budgets() {
  const [budgets, setBudgets] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    qboAccountId: '',
    qboClassId: '',
    name: '',
    monthlyBudgetAmount: '',
    alertThresholds: '80,100',
    alertChannels: ['email'],
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [budgetsRes, accountsRes, classesRes] = await Promise.all([
        axios.get('/api/budgets'),
        axios.get('/api/qbo/accounts'),
        axios.get('/api/qbo/classes'),
      ]);

      setBudgets(budgetsRes.data);
      setAccounts(accountsRes.data);
      setClasses(classesRes.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const thresholds = formData.alertThresholds.split(',').map(t => parseInt(t.trim()));

      await axios.post('/api/budgets', {
        qboAccountId: formData.qboAccountId,
        qboClassId: formData.qboClassId || undefined,
        name: formData.name,
        monthlyBudgetAmount: parseFloat(formData.monthlyBudgetAmount),
        alertThresholds: thresholds,
        alertChannels: formData.alertChannels,
      });

      setSuccess('Budget created successfully!');
      setShowForm(false);
      setFormData({
        qboAccountId: '',
        qboClassId: '',
        name: '',
        monthlyBudgetAmount: '',
        alertThresholds: '80,100',
        alertChannels: ['email'],
      });
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create budget');
    }
  };

  const handleDelete = async (budgetId: number) => {
    if (!confirm('Are you sure you want to delete this budget?')) return;

    try {
      await axios.delete(`/api/budgets/${budgetId}`);
      setSuccess('Budget deleted successfully!');
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete budget');
    }
  };

  const toggleChannel = (channel: 'email' | 'slack') => {
    setFormData(prev => ({
      ...prev,
      alertChannels: prev.alertChannels.includes(channel)
        ? prev.alertChannels.filter(c => c !== channel)
        : [...prev.alertChannels, channel],
    }));
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading">Loading budgets...</div>
      </div>
    );
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1>Budgets</h1>
        <button onClick={() => setShowForm(!showForm)} className="button button-primary">
          {showForm ? 'Cancel' : '+ Create Budget'}
        </button>
      </div>

      {error && <div className="error">{error}</div>}
      {success && <div className="success">{success}</div>}

      {showForm && (
        <div className="card" style={{ marginBottom: '24px' }}>
          <h2 style={{ marginBottom: '16px' }}>Create New Budget</h2>
          <form onSubmit={handleSubmit}>
            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600 }}>
              Budget Name
            </label>
            <input
              type="text"
              className="input"
              placeholder="e.g., Advertising Budget"
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              required
            />

            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600 }}>
              Account
            </label>
            <select
              className="input"
              value={formData.qboAccountId}
              onChange={e => setFormData({ ...formData, qboAccountId: e.target.value })}
              required
            >
              <option value="">Select an account</option>
              {accounts.map(acc => (
                <option key={acc.qbo_account_id} value={acc.qbo_account_id}>
                  {acc.name} ({acc.account_type})
                </option>
              ))}
            </select>

            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600 }}>
              Class/Department (Optional)
            </label>
            <select
              className="input"
              value={formData.qboClassId}
              onChange={e => setFormData({ ...formData, qboClassId: e.target.value })}
            >
              <option value="">None</option>
              {classes.map(cls => (
                <option key={cls.qbo_class_id} value={cls.qbo_class_id}>
                  {cls.name}
                </option>
              ))}
            </select>

            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600 }}>
              Monthly Budget Amount ($)
            </label>
            <input
              type="number"
              step="0.01"
              className="input"
              placeholder="5000"
              value={formData.monthlyBudgetAmount}
              onChange={e => setFormData({ ...formData, monthlyBudgetAmount: e.target.value })}
              required
            />

            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600 }}>
              Alert Thresholds (comma-separated %)
            </label>
            <input
              type="text"
              className="input"
              placeholder="80,100"
              value={formData.alertThresholds}
              onChange={e => setFormData({ ...formData, alertThresholds: e.target.value })}
              required
            />

            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600 }}>
              Alert Channels
            </label>
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '8px' }}>
                <input
                  type="checkbox"
                  checked={formData.alertChannels.includes('email')}
                  onChange={() => toggleChannel('email')}
                  style={{ marginRight: '8px' }}
                />
                Email
              </label>
              <label style={{ display: 'block' }}>
                <input
                  type="checkbox"
                  checked={formData.alertChannels.includes('slack')}
                  onChange={() => toggleChannel('slack')}
                  style={{ marginRight: '8px' }}
                />
                Slack
              </label>
            </div>

            <button type="submit" className="button button-primary">
              Create Budget
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <h2 style={{ marginBottom: '16px' }}>Your Budgets</h2>
        {budgets.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#95a5a6', padding: '40px' }}>
            No budgets created yet. Click "Create Budget" to get started.
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Monthly Budget</th>
                <th>Thresholds</th>
                <th>Channels</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {budgets.map(budget => (
                <tr key={budget.id}>
                  <td><strong>{budget.name}</strong></td>
                  <td>${budget.monthly_budget_amount.toFixed(2)}</td>
                  <td>{budget.alert_thresholds.join(', ')}%</td>
                  <td>{budget.alert_channels.join(', ')}</td>
                  <td>
                    {budget.active ? (
                      <span className="badge badge-success">Active</span>
                    ) : (
                      <span className="badge badge-secondary">Paused</span>
                    )}
                  </td>
                  <td>
                    <button
                      onClick={() => handleDelete(budget.id)}
                      className="button button-danger"
                      style={{ padding: '6px 12px', fontSize: '12px' }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
