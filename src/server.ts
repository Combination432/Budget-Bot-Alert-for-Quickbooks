import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import cron from 'node-cron';
import routes from './routes';
import { errorHandler } from './middleware/errorHandler';
import logger from './config/logger';
import nightlyBudgetCheck from './jobs/nightlyBudgetCheck';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  next();
});

// API routes
app.use('/api', routes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'Budget Alert Bot for QuickBooks Online',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      qbo: '/api/qbo',
      budgets: '/api/budgets',
      dashboard: '/api/dashboard',
    },
  });
});

// Error handling
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Schedule nightly budget check job
const cronSchedule = process.env.CRON_NIGHTLY_CHECK || '0 2 * * *'; // Default: 2 AM daily
logger.info(`Scheduling nightly budget check with cron: ${cronSchedule}`);

cron.schedule(cronSchedule, async () => {
  logger.info('Running scheduled nightly budget check');
  try {
    await nightlyBudgetCheck.run();
  } catch (error) {
    logger.error('Scheduled job failed:', error);
  }
});

// Start server
app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`API URL: http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  process.exit(0);
});

export default app;
