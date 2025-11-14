# Budget vs Actual Alert Bot for QuickBooks Online

A proactive alerting system that monitors your QuickBooks Online budgets and sends notifications when spending is off track.

## Features

- **Simple Budget Management**: Create budgets per account or class with customizable thresholds
- **Automated Monitoring**: Nightly comparison of actual spending vs budgets
- **Proactive Alerts**: Email and Slack notifications when spending exceeds thresholds
- **Real-time Dashboard**: Visual overview of all budgets and their status
- **QuickBooks Integration**: Seamless OAuth connection to QuickBooks Online

## Quick Start

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- QuickBooks Online Developer Account
- Email service (Gmail, SendGrid, etc.)
- (Optional) Slack workspace for notifications

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd Budget-Bot-Alert-for-Quickbooks
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Set up the database:
```bash
# Create the database
createdb budget_alert_bot

# Run migrations
npm run db:migrate
```

5. Start the development server:
```bash
npm run dev
```

The API will be available at `http://localhost:3000`

## Configuration

### QuickBooks Online Setup

1. Go to [QuickBooks Developer Portal](https://developer.intuit.com/)
2. Create a new app
3. Get your Client ID and Client Secret
4. Set redirect URI to `http://localhost:3000/api/qbo/callback` (for development)
5. Add credentials to `.env`

### Email Setup

Configure your email service in `.env`. Example for Gmail:
- Enable 2-factor authentication
- Generate an app-specific password
- Add credentials to `EMAIL_USER` and `EMAIL_PASSWORD`

### Slack Setup (Optional)

1. Create a Slack app or incoming webhook
2. Add the webhook URL to `SLACK_WEBHOOK_URL` in `.env`

## API Documentation

### Authentication

#### Register
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securepassword",
  "organizationName": "My Company"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securepassword"
}
```

### QuickBooks Connection

#### Connect to QuickBooks
```http
GET /api/qbo/connect
```

#### Get Connection Status
```http
GET /api/qbo/status
```

### Budgets

#### Create Budget
```http
POST /api/budgets
Content-Type: application/json

{
  "qboAccountId": "123",
  "qboClassId": "456",
  "name": "Advertising Budget",
  "monthlyBudgetAmount": 5000,
  "alertThresholds": [80, 100],
  "alertChannels": ["email", "slack"]
}
```

#### List Budgets
```http
GET /api/budgets
```

#### Update Budget
```http
PUT /api/budgets/:id
Content-Type: application/json

{
  "monthlyBudgetAmount": 6000,
  "alertThresholds": [75, 90, 100]
}
```

#### Delete Budget
```http
DELETE /api/budgets/:id
```

### Dashboard

#### Get Budget Status
```http
GET /api/dashboard/status
```

## Scheduled Jobs

### Nightly Budget Check

Runs automatically based on `CRON_NIGHTLY_CHECK` schedule (default: 2 AM daily).

To run manually:
```bash
npm run jobs:nightly
```

## Database Schema

- `users` - User accounts
- `organizations` - Companies/organizations
- `qbo_connections` - QuickBooks OAuth tokens and metadata
- `budgets` - Budget configurations
- `monthly_actuals` - Cached monthly actual amounts
- `alert_events` - Alert history

## Development

```bash
# Run in development mode with auto-reload
npm run dev

# Build for production
npm run build

# Run production build
npm start

# Run tests
npm test
```

## Deployment

### Environment Variables

Ensure all required environment variables are set in production:
- Change `NODE_ENV` to `production`
- Update `QBO_ENVIRONMENT` to `production`
- Set secure `JWT_SECRET`
- Configure production database
- Update `QBO_REDIRECT_URI` to production URL

### Database Migration

```bash
npm run db:migrate
```

## Architecture

```
├── src/
│   ├── config/          # Configuration files
│   ├── controllers/     # Route controllers
│   ├── middleware/      # Express middleware
│   ├── models/          # Database models
│   ├── routes/          # API routes
│   ├── services/        # Business logic
│   │   ├── auth.service.ts
│   │   ├── qbo.service.ts
│   │   ├── budget.service.ts
│   │   ├── email.service.ts
│   │   └── slack.service.ts
│   ├── jobs/            # Scheduled jobs
│   ├── utils/           # Utility functions
│   └── server.ts        # Application entry point
├── migrations/          # Database migrations
└── client/              # React frontend (future)
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

MIT

## Support

For issues and questions, please open a GitHub issue.
