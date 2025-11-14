import { Response } from 'express';
import budgetService from '../services/budget.service';
import { AuthRequest } from '../middleware/auth';
import { query } from '../config/database';
import logger from '../config/logger';

export class DashboardController {
  async getStatus(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const budgetStatuses = await budgetService.getBudgetStatus(req.user.organizationId);

      // Add summary stats
      const summary = {
        total: budgetStatuses.length,
        ok: budgetStatuses.filter(b => b.status === 'ok').length,
        warning: budgetStatuses.filter(b => b.status === 'warning').length,
        over: budgetStatuses.filter(b => b.status === 'over').length,
        totalBudget: budgetStatuses.reduce((sum, b) => sum + b.budget_amount, 0),
        totalActual: budgetStatuses.reduce((sum, b) => sum + b.actual_amount, 0),
      };

      res.json({
        summary,
        budgets: budgetStatuses,
      });
    } catch (error: any) {
      logger.error('Dashboard status controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async getAlertHistory(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = await query(
        `SELECT ae.*, b.name as budget_name
         FROM alert_events ae
         JOIN budgets b ON ae.budget_id = b.id
         WHERE b.organization_id = $1
         ORDER BY ae.sent_at DESC
         LIMIT $2 OFFSET $3`,
        [req.user.organizationId, limit, offset]
      );

      res.json(result.rows);
    } catch (error: any) {
      logger.error('Alert history controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }
}

export default new DashboardController();
