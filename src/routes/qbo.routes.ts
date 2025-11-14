import { Router } from 'express';
import qboController from '../controllers/qbo.controller';
import { authenticate, optionalAuth } from '../middleware/auth';

const router = Router();

router.get('/connect', authenticate, qboController.connect);
router.get('/callback', optionalAuth, qboController.callback);
router.get('/status', authenticate, qboController.status);
router.post('/sync', authenticate, qboController.sync);
router.post('/disconnect', authenticate, qboController.disconnect);
router.get('/accounts', authenticate, qboController.getAccounts);
router.get('/classes', authenticate, qboController.getClasses);

export default router;
