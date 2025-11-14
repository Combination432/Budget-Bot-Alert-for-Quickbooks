# Testing Guide

## Manual Testing Checklist

### 1. User Registration & Authentication

- [ ] Register new user with valid email/password/org name
- [ ] Register fails with duplicate email
- [ ] Login with correct credentials succeeds
- [ ] Login with incorrect credentials fails
- [ ] JWT token is returned and stored
- [ ] Protected routes require authentication
- [ ] Logout clears token

### 2. QuickBooks Connection

- [ ] Connect to QuickBooks OAuth flow
- [ ] Successfully authorize and callback
- [ ] QBO connection status shows as connected
- [ ] Company name displays correctly
- [ ] Sync accounts from QuickBooks
- [ ] Sync classes from QuickBooks
- [ ] Disconnect removes connection
- [ ] Token refresh works automatically

### 3. Budget Management

- [ ] Create budget with account only
- [ ] Create budget with account + class
- [ ] Set custom alert thresholds
- [ ] Select multiple alert channels
- [ ] View list of all budgets
- [ ] Update existing budget
- [ ] Delete budget
- [ ] Validation prevents negative amounts
- [ ] Validation requires at least one channel

### 4. Dashboard

- [ ] Dashboard loads budget statuses
- [ ] Summary cards show correct counts
- [ ] Budget table displays all active budgets
- [ ] Utilization percentages calculated correctly
- [ ] Status badges show correct colors
- [ ] Month progress displays accurately
- [ ] Refresh button updates data

### 5. Alerts & Notifications

- [ ] Email alert sent when threshold crossed
- [ ] Slack alert sent when threshold crossed
- [ ] Alert content includes all required info
- [ ] No duplicate alerts for same threshold
- [ ] Multiple thresholds trigger separately
- [ ] Alert recorded in database

### 6. Nightly Job

- [ ] Job runs on schedule
- [ ] Processes all active organizations
- [ ] Calculates actuals from QBO correctly
- [ ] Compares against budgets
- [ ] Sends alerts when appropriate
- [ ] Records alert events
- [ ] Handles errors gracefully

## API Testing with curl

### Register
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "organizationName": "Test Org"
  }'
```

### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

### Create Budget
```bash
TOKEN="your-jwt-token"

curl -X POST http://localhost:3000/api/budgets \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "qboAccountId": "123",
    "name": "Advertising Budget",
    "monthlyBudgetAmount": 5000,
    "alertThresholds": [80, 100],
    "alertChannels": ["email", "slack"]
  }'
```

### Get Dashboard
```bash
curl http://localhost:3000/api/dashboard/status \
  -H "Authorization: Bearer $TOKEN"
```

### QBO Sync
```bash
curl -X POST http://localhost:3000/api/qbo/sync \
  -H "Authorization: Bearer $TOKEN"
```

## Database Testing

### Check Data
```sql
-- View users
SELECT id, email, created_at FROM users;

-- View budgets
SELECT id, name, monthly_budget_amount, active FROM budgets;

-- View alert events
SELECT * FROM alert_events ORDER BY sent_at DESC LIMIT 10;

-- View monthly actuals
SELECT b.name, ma.year, ma.month, ma.actual_amount
FROM monthly_actuals ma
JOIN budgets b ON ma.budget_id = b.id
ORDER BY ma.year DESC, ma.month DESC;
```

## Email Testing

### Test Email Configuration
```typescript
// Add to src/test-email.ts
import emailService from './services/email.service';

async function testEmail() {
  const mockBudgetStatus = {
    budget: {
      id: 1,
      name: 'Test Budget',
      monthly_budget_amount: 5000,
      alert_thresholds: [80, 100],
      alert_channels: ['email'],
    },
    actual_amount: 4400,
    budget_amount: 5000,
    utilization_pct: 88,
    month_progress_pct: 55,
    status: 'warning',
    account_name: 'Advertising',
  };

  await emailService.sendBudgetAlert(
    'test@example.com',
    mockBudgetStatus,
    80
  );

  console.log('Test email sent!');
}

testEmail();
```

## Slack Testing

### Test Slack Webhook
```bash
curl -X POST YOUR_SLACK_WEBHOOK_URL \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Test message from Budget Alert Bot"
  }'
```

## Load Testing

### Using Apache Bench
```bash
# Test login endpoint
ab -n 100 -c 10 -p login.json -T application/json \
  http://localhost:3000/api/auth/login

# Test dashboard (requires auth token)
ab -n 100 -c 10 -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/dashboard/status
```

## Automated Testing (Future)

### Jest Test Structure
```
tests/
  ├── unit/
  │   ├── services/
  │   │   ├── auth.service.test.ts
  │   │   ├── budget.service.test.ts
  │   │   └── qbo.service.test.ts
  │   └── utils/
  ├── integration/
  │   ├── auth.test.ts
  │   ├── budgets.test.ts
  │   └── qbo.test.ts
  └── e2e/
      └── full-flow.test.ts
```

### Sample Test
```typescript
// tests/unit/services/budget.service.test.ts
import budgetService from '../../../src/services/budget.service';

describe('BudgetService', () => {
  describe('createBudget', () => {
    it('should create a budget with valid data', async () => {
      const budgetData = {
        qboAccountId: '123',
        name: 'Test Budget',
        monthlyBudgetAmount: 5000,
        alertThresholds: [80, 100],
        alertChannels: ['email'],
      };

      const budget = await budgetService.createBudget(1, budgetData);

      expect(budget.name).toBe('Test Budget');
      expect(budget.monthly_budget_amount).toBe(5000);
    });

    it('should fail with negative amount', async () => {
      const budgetData = {
        qboAccountId: '123',
        name: 'Test Budget',
        monthlyBudgetAmount: -100,
        alertThresholds: [80],
        alertChannels: ['email'],
      };

      await expect(
        budgetService.createBudget(1, budgetData)
      ).rejects.toThrow('Budget amount must be greater than 0');
    });
  });
});
```

## Regression Testing

Before each release:
1. Run through complete user flow
2. Test all API endpoints
3. Verify database migrations
4. Check email/Slack notifications
5. Run nightly job manually
6. Verify QBO OAuth flow
7. Test error handling
8. Check logs for warnings/errors

## Performance Benchmarks

Target metrics:
- API response time: < 200ms (p95)
- Dashboard load: < 500ms
- Budget creation: < 300ms
- Nightly job: < 5 minutes for 1000 budgets
- Database queries: < 100ms

## Security Testing

- [ ] SQL injection prevention
- [ ] XSS prevention
- [ ] CSRF protection
- [ ] Rate limiting
- [ ] Authentication bypass attempts
- [ ] Authorization checks
- [ ] Sensitive data exposure
- [ ] Token expiration
