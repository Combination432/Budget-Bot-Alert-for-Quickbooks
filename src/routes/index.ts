import { Router } from 'express';
import authRoutes from './auth.routes';
import qboRoutes from './qbo.routes';
import budgetRoutes from './budget.routes';
import dashboardRoutes from './dashboard.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/qbo', qboRoutes);
router.use('/budgets', budgetRoutes);
router.use('/dashboard', dashboardRoutes);

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default router;
