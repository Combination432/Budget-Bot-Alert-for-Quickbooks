import { query } from '../config/database';
import { Budget, BudgetStatus, MonthlyActual } from '../types';
import { ApiError } from '../middleware/errorHandler';
import logger from '../config/logger';
import qboService from './qbo.service';

export class BudgetService {
  async createBudget(organizationId: number, budgetData: {
    qboAccountId: string;
    qboClassId?: string;
    name: string;
    monthlyBudgetAmount: number;
    alertThresholds?: number[];
    alertChannels?: ('email' | 'slack')[];
  }): Promise<Budget> {
    try {
      const {
        qboAccountId,
        qboClassId,
        name,
        monthlyBudgetAmount,
        alertThresholds = [80, 100],
        alertChannels = ['email'],
      } = budgetData;

      // Validate budget amount
      if (monthlyBudgetAmount <= 0) {
        throw new ApiError(400, 'Budget amount must be greater than 0');
      }

      // Validate alert channels
      if (alertChannels.length === 0) {
        throw new ApiError(400, 'At least one alert channel is required');
      }

      const result = await query(
        `INSERT INTO budgets
         (organization_id, qbo_account_id, qbo_class_id, name, monthly_budget_amount, alert_thresholds, alert_channels, active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, true)
         RETURNING *`,
        [
          organizationId,
          qboAccountId,
          qboClassId || null,
          name,
          monthlyBudgetAmount,
          JSON.stringify(alertThresholds),
          JSON.stringify(alertChannels),
        ]
      );

      logger.info('Budget created', { budgetId: result.rows[0].id, organizationId });

      return this.parseBudget(result.rows[0]);
    } catch (error) {
      logger.error('Create budget error:', error);
      throw error;
    }
  }

  async getBudgets(organizationId: number, filters?: {
    active?: boolean;
    accountId?: string;
  }): Promise<Budget[]> {
    let sql = 'SELECT * FROM budgets WHERE organization_id = $1';
    const params: any[] = [organizationId];
    let paramIndex = 2;

    if (filters?.active !== undefined) {
      sql += ` AND active = $${paramIndex}`;
      params.push(filters.active);
      paramIndex++;
    }

    if (filters?.accountId) {
      sql += ` AND qbo_account_id = $${paramIndex}`;
      params.push(filters.accountId);
      paramIndex++;
    }

    sql += ' ORDER BY created_at DESC';

    const result = await query(sql, params);

    return result.rows.map(row => this.parseBudget(row));
  }

  async getBudgetById(budgetId: number, organizationId: number): Promise<Budget> {
    const result = await query(
      'SELECT * FROM budgets WHERE id = $1 AND organization_id = $2',
      [budgetId, organizationId]
    );

    if (result.rows.length === 0) {
      throw new ApiError(404, 'Budget not found');
    }

    return this.parseBudget(result.rows[0]);
  }

  async updateBudget(
    budgetId: number,
    organizationId: number,
    updates: Partial<{
      name: string;
      monthlyBudgetAmount: number;
      alertThresholds: number[];
      alertChannels: ('email' | 'slack')[];
      active: boolean;
    }>
  ): Promise<Budget> {
    const budget = await this.getBudgetById(budgetId, organizationId);

    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (updates.name !== undefined) {
      fields.push(`name = $${paramIndex}`);
      values.push(updates.name);
      paramIndex++;
    }

    if (updates.monthlyBudgetAmount !== undefined) {
      if (updates.monthlyBudgetAmount <= 0) {
        throw new ApiError(400, 'Budget amount must be greater than 0');
      }
      fields.push(`monthly_budget_amount = $${paramIndex}`);
      values.push(updates.monthlyBudgetAmount);
      paramIndex++;
    }

    if (updates.alertThresholds !== undefined) {
      fields.push(`alert_thresholds = $${paramIndex}`);
      values.push(JSON.stringify(updates.alertThresholds));
      paramIndex++;
    }

    if (updates.alertChannels !== undefined) {
      if (updates.alertChannels.length === 0) {
        throw new ApiError(400, 'At least one alert channel is required');
      }
      fields.push(`alert_channels = $${paramIndex}`);
      values.push(JSON.stringify(updates.alertChannels));
      paramIndex++;
    }

    if (updates.active !== undefined) {
      fields.push(`active = $${paramIndex}`);
      values.push(updates.active);
      paramIndex++;
    }

    if (fields.length === 0) {
      return budget;
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(budgetId, organizationId);

    const sql = `UPDATE budgets SET ${fields.join(', ')} WHERE id = $${paramIndex} AND organization_id = $${paramIndex + 1} RETURNING *`;

    const result = await query(sql, values);

    logger.info('Budget updated', { budgetId, organizationId });

    return this.parseBudget(result.rows[0]);
  }

  async deleteBudget(budgetId: number, organizationId: number): Promise<void> {
    const result = await query(
      'DELETE FROM budgets WHERE id = $1 AND organization_id = $2',
      [budgetId, organizationId]
    );

    if (result.rowCount === 0) {
      throw new ApiError(404, 'Budget not found');
    }

    logger.info('Budget deleted', { budgetId, organizationId });
  }

  async getBudgetStatus(organizationId: number): Promise<BudgetStatus[]> {
    const budgets = await this.getBudgets(organizationId, { active: true });

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    const statuses: BudgetStatus[] = [];

    for (const budget of budgets) {
      const actual = await this.getOrCalculateActual(budget, year, month);
      const monthProgress = this.calculateMonthProgress();

      const utilizationPct = budget.monthly_budget_amount > 0
        ? (actual / budget.monthly_budget_amount) * 100
        : 0;

      let status: 'ok' | 'warning' | 'over' = 'ok';
      const thresholds = budget.alert_thresholds.sort((a, b) => a - b);

      if (utilizationPct >= 100) {
        status = 'over';
      } else if (thresholds.length > 0 && utilizationPct >= thresholds[0]) {
        status = 'warning';
      }

      // Get account and class names
      const accountResult = await query(
        'SELECT name FROM qbo_accounts WHERE organization_id = $1 AND qbo_account_id = $2',
        [organizationId, budget.qbo_account_id]
      );

      let className: string | undefined;
      if (budget.qbo_class_id) {
        const classResult = await query(
          'SELECT name FROM qbo_classes WHERE organization_id = $1 AND qbo_class_id = $2',
          [organizationId, budget.qbo_class_id]
        );
        className = classResult.rows[0]?.name;
      }

      statuses.push({
        budget,
        actual_amount: actual,
        budget_amount: budget.monthly_budget_amount,
        utilization_pct: utilizationPct,
        month_progress_pct: monthProgress,
        status,
        account_name: accountResult.rows[0]?.name,
        class_name: className,
      });
    }

    return statuses;
  }

  async getOrCalculateActual(budget: Budget, year: number, month: number): Promise<number> {
    // Check if we have cached actual
    const cachedResult = await query(
      'SELECT actual_amount FROM monthly_actuals WHERE budget_id = $1 AND year = $2 AND month = $3',
      [budget.id, year, month]
    );

    if (cachedResult.rows.length > 0) {
      return parseFloat(cachedResult.rows[0].actual_amount);
    }

    // Calculate from QBO
    const actual = await this.calculateActualFromQBO(budget, year, month);

    // Cache the result
    await query(
      `INSERT INTO monthly_actuals (organization_id, budget_id, year, month, actual_amount)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (budget_id, year, month)
       DO UPDATE SET actual_amount = $5, last_calculated_at = CURRENT_TIMESTAMP`,
      [budget.organization_id, budget.id, year, month, actual]
    );

    return actual;
  }

  private async calculateActualFromQBO(budget: Budget, year: number, month: number): Promise<number> {
    try {
      const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const plData = await qboService.fetchProfitAndLoss(
        budget.organization_id,
        startDate,
        endDate,
        budget.qbo_account_id,
        budget.qbo_class_id
      );

      // Parse P&L data to extract amount for this account
      const amount = this.extractAmountFromPL(plData, budget.qbo_account_id);

      return Math.abs(amount); // Return absolute value for expense accounts
    } catch (error) {
      logger.error('Error calculating actual from QBO:', error);
      return 0;
    }
  }

  private extractAmountFromPL(plData: any, accountId: string): number {
    // Simplified P&L parsing - in production, this would need more robust parsing
    // The QBO P&L report structure is nested, so we'd need to traverse it
    // For now, return 0 as placeholder
    // TODO: Implement proper P&L parsing based on QBO report structure
    return 0;
  }

  private calculateMonthProgress(): number {
    const now = new Date();
    const dayOfMonth = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

    return (dayOfMonth / daysInMonth) * 100;
  }

  private parseBudget(row: any): Budget {
    return {
      ...row,
      monthly_budget_amount: parseFloat(row.monthly_budget_amount),
      alert_thresholds: Array.isArray(row.alert_thresholds)
        ? row.alert_thresholds
        : JSON.parse(row.alert_thresholds || '[]'),
      alert_channels: Array.isArray(row.alert_channels)
        ? row.alert_channels
        : JSON.parse(row.alert_channels || '[]'),
    };
  }
}

export default new BudgetService();
