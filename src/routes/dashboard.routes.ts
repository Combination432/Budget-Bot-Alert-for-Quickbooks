import { Router } from 'express';
import dashboardController from '../controllers/dashboard.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.get('/status', authenticate, dashboardController.getStatus);
router.get('/alerts/history', authenticate, dashboardController.getAlertHistory);

export default router;
