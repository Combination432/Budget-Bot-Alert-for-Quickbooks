# Deployment Guide

This guide covers deploying the Budget Alert Bot to production.

## Prerequisites

- Node.js 18+ installed
- PostgreSQL 14+ database
- QuickBooks Online Developer account
- Email service (Gmail, SendGrid, etc.)
- (Optional) Slack workspace

## Production Deployment Steps

### 1. Database Setup

```bash
# Create production database
createdb budget_alert_bot_production

# Set up environment variable
export DATABASE_URL=postgresql://user:password@host:5432/budget_alert_bot_production

# Run migrations
psql $DATABASE_URL < migrations/1700000000000_initial-schema.sql
```

### 2. Environment Configuration

Create a `.env` file in production with the following:

```env
NODE_ENV=production
PORT=3000
API_BASE_URL=https://yourdomain.com

# Database
DATABASE_URL=postgresql://user:password@host:5432/budget_alert_bot_production

# JWT
JWT_SECRET=your-super-secure-random-secret-here
JWT_EXPIRES_IN=7d

# QuickBooks
QBO_CLIENT_ID=your-production-client-id
QBO_CLIENT_SECRET=your-production-client-secret
QBO_REDIRECT_URI=https://yourdomain.com/api/qbo/callback
QBO_ENVIRONMENT=production

# Email
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@domain.com
EMAIL_PASSWORD=your-app-password
EMAIL_FROM=Budget Alert Bot <noreply@yourdomain.com>

# Slack (optional)
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/WEBHOOK/URL

# Cron Schedule
CRON_NIGHTLY_CHECK=0 2 * * *

# Logging
LOG_LEVEL=info
```

### 3. Build the Application

```bash
# Install dependencies
npm install --production

# Build TypeScript
npm run build

# The built files will be in the 'dist' directory
```

### 4. Process Management

Use PM2 for process management:

```bash
# Install PM2 globally
npm install -g pm2

# Start the application
pm2 start dist/server.js --name budget-alert-bot

# Save PM2 configuration
pm2 save

# Set up PM2 to start on system boot
pm2 startup
```

### 5. Nginx Configuration (Optional)

If you're using Nginx as a reverse proxy:

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 6. SSL Certificate

Use Let's Encrypt for free SSL:

```bash
sudo apt-get install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

### 7. QuickBooks OAuth Setup

1. Log in to [QuickBooks Developer Portal](https://developer.intuit.com/)
2. Create a production app
3. Set redirect URI to `https://yourdomain.com/api/qbo/callback`
4. Get production credentials and update `.env`

## Docker Deployment (Alternative)

### Dockerfile

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["node", "dist/server.js"]
```

### docker-compose.yml

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://postgres:password@db:5432/budget_alert_bot
    depends_on:
      - db
    restart: unless-stopped

  db:
    image: postgres:14-alpine
    environment:
      - POSTGRES_DB=budget_alert_bot
      - POSTGRES_PASSWORD=password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped

volumes:
  postgres_data:
```

### Deploy with Docker

```bash
# Build and start
docker-compose up -d

# View logs
docker-compose logs -f

# Run migrations
docker-compose exec app psql $DATABASE_URL < migrations/1700000000000_initial-schema.sql
```

## Monitoring & Maintenance

### Logs

```bash
# PM2 logs
pm2 logs budget-alert-bot

# Docker logs
docker-compose logs -f app
```

### Database Backups

```bash
# Create backup
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql

# Restore from backup
psql $DATABASE_URL < backup_20231215.sql
```

### Health Checks

Monitor the health endpoint:

```bash
curl https://yourdomain.com/api/health
```

## Scaling Considerations

### For High Volume

1. **Database Connection Pooling**: Already configured in `src/config/database.ts`
2. **Horizontal Scaling**: Deploy multiple instances behind a load balancer
3. **Job Queue**: For very high volumes, move the nightly job to a queue system (Bull, BullMQ)
4. **Caching**: Add Redis for caching QBO data

### Performance Tips

- Index frequently queried database columns
- Cache QuickBooks API responses
- Use database read replicas for reporting
- Implement rate limiting for API endpoints

## Troubleshooting

### Common Issues

**QuickBooks Token Expired**
- Tokens are automatically refreshed
- If refresh fails, users need to reconnect via Settings page

**Email Not Sending**
- Check SMTP credentials
- Verify firewall allows outbound SMTP
- Check email service logs

**Nightly Job Not Running**
- Verify cron schedule in PM2/Docker
- Check application logs for errors
- Ensure QuickBooks connection is active

**Database Connection Issues**
- Verify DATABASE_URL is correct
- Check database server is accessible
- Ensure connection pool settings are appropriate

## Security Checklist

- [ ] JWT_SECRET is a strong random value
- [ ] Database credentials are secure
- [ ] SSL certificate is installed and valid
- [ ] QuickBooks OAuth uses production credentials
- [ ] Email credentials are app-specific passwords
- [ ] Firewall rules are configured
- [ ] Regular backups are scheduled
- [ ] Logs are rotated and archived
- [ ] Rate limiting is enabled
- [ ] CORS is configured properly

## Support

For issues and questions, refer to:
- Application logs
- QuickBooks API documentation
- GitHub issues
