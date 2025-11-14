import { Router } from 'express';
import budgetController from '../controllers/budget.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post('/', authenticate, budgetController.create);
router.get('/', authenticate, budgetController.list);
router.get('/:id', authenticate, budgetController.get);
router.put('/:id', authenticate, budgetController.update);
router.delete('/:id', authenticate, budgetController.delete);

export default router;
