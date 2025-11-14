import { Response } from 'express';
import budgetService from '../services/budget.service';
import { AuthRequest } from '../middleware/auth';
import logger from '../config/logger';

export class BudgetController {
  async create(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const budget = await budgetService.createBudget(req.user.organizationId, req.body);

      res.status(201).json(budget);
    } catch (error: any) {
      logger.error('Create budget controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async list(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const filters: any = {};

      if (req.query.active !== undefined) {
        filters.active = req.query.active === 'true';
      }

      if (req.query.accountId) {
        filters.accountId = req.query.accountId as string;
      }

      const budgets = await budgetService.getBudgets(req.user.organizationId, filters);

      res.json(budgets);
    } catch (error: any) {
      logger.error('List budgets controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async get(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const budgetId = parseInt(req.params.id);
      const budget = await budgetService.getBudgetById(budgetId, req.user.organizationId);

      res.json(budget);
    } catch (error: any) {
      logger.error('Get budget controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async update(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const budgetId = parseInt(req.params.id);
      const budget = await budgetService.updateBudget(
        budgetId,
        req.user.organizationId,
        req.body
      );

      res.json(budget);
    } catch (error: any) {
      logger.error('Update budget controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async delete(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const budgetId = parseInt(req.params.id);
      await budgetService.deleteBudget(budgetId, req.user.organizationId);

      res.json({ success: true });
    } catch (error: any) {
      logger.error('Delete budget controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }
}

export default new BudgetController();
