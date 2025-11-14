import nodemailer from 'nodemailer';
import { BudgetStatus } from '../types';
import logger from '../config/logger';

export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT || '587'),
      secure: process.env.EMAIL_SECURE === 'true',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
      },
    });
  }

  async sendBudgetAlert(
    to: string | string[],
    budgetStatus: BudgetStatus,
    threshold: number
  ): Promise<void> {
    try {
      const subject = this.buildAlertSubject(budgetStatus);
      const html = this.buildAlertHtml(budgetStatus, threshold);

      await this.transporter.sendMail({
        from: process.env.EMAIL_FROM || 'Budget Alert Bot <noreply@budgetalertbot.com>',
        to: Array.isArray(to) ? to.join(', ') : to,
        subject,
        html,
      });

      logger.info('Budget alert email sent', {
        budgetId: budgetStatus.budget.id,
        to,
        threshold,
      });
    } catch (error) {
      logger.error('Email send error:', error);
      throw error;
    }
  }

  async sendWeeklyDigest(
    to: string | string[],
    budgetStatuses: BudgetStatus[]
  ): Promise<void> {
    try {
      const subject = 'Weekly Budget Health Digest';
      const html = this.buildDigestHtml(budgetStatuses);

      await this.transporter.sendMail({
        from: process.env.EMAIL_FROM || 'Budget Alert Bot <noreply@budgetalertbot.com>',
        to: Array.isArray(to) ? to.join(', ') : to,
        subject,
        html,
      });

      logger.info('Weekly digest email sent', { to });
    } catch (error) {
      logger.error('Digest email send error:', error);
      throw error;
    }
  }

  private buildAlertSubject(budgetStatus: BudgetStatus): string {
    const { budget, utilization_pct } = budgetStatus;
    const status = utilization_pct >= 100 ? 'OVER' : 'WARNING';

    return `[${status}] ${budget.name} at ${utilization_pct.toFixed(0)}% of budget`;
  }

  private buildAlertHtml(budgetStatus: BudgetStatus, threshold: number): string {
    const {
      budget,
      actual_amount,
      budget_amount,
      utilization_pct,
      month_progress_pct,
      account_name,
      class_name,
    } = budgetStatus;

    const now = new Date();
    const monthName = now.toLocaleString('default', { month: 'long' });
    const dayOfMonth = now.getDate();

    const statusEmoji = utilization_pct >= 100 ? '🚨' : '⚠️';

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #f4f4f4; padding: 20px; border-radius: 5px; margin-bottom: 20px; }
          .alert { background: ${utilization_pct >= 100 ? '#fee' : '#fef8e7'}; padding: 20px; border-left: 4px solid ${utilization_pct >= 100 ? '#e74c3c' : '#f39c12'}; margin-bottom: 20px; }
          .stats { background: #f9f9f9; padding: 15px; border-radius: 5px; margin-bottom: 20px; }
          .stat-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e0e0e0; }
          .stat-label { font-weight: bold; }
          .button { display: inline-block; padding: 12px 24px; background: #3498db; color: white; text-decoration: none; border-radius: 5px; margin-top: 15px; }
          .footer { text-align: center; color: #777; font-size: 12px; margin-top: 30px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2>${statusEmoji} Budget Alert: ${budget.name}</h2>
          </div>

          <div class="alert">
            <p><strong>Your spending is at ${utilization_pct.toFixed(1)}% of your monthly budget, and it's only ${monthName} ${dayOfMonth}.</strong></p>
          </div>

          <div class="stats">
            <h3>Budget Details</h3>
            <div class="stat-row">
              <span class="stat-label">Account:</span>
              <span>${account_name || budget.qbo_account_id}</span>
            </div>
            ${class_name ? `
            <div class="stat-row">
              <span class="stat-label">Class/Department:</span>
              <span>${class_name}</span>
            </div>
            ` : ''}
            <div class="stat-row">
              <span class="stat-label">Monthly Budget:</span>
              <span>$${budget_amount.toFixed(2)}</span>
            </div>
            <div class="stat-row">
              <span class="stat-label">Actual Spend (MTD):</span>
              <span>$${actual_amount.toFixed(2)}</span>
            </div>
            <div class="stat-row">
              <span class="stat-label">Utilization:</span>
              <span><strong>${utilization_pct.toFixed(1)}%</strong></span>
            </div>
            <div class="stat-row">
              <span class="stat-label">Month Progress:</span>
              <span>${month_progress_pct.toFixed(0)}%</span>
            </div>
          </div>

          <p>
            <a href="${process.env.API_BASE_URL}/dashboard" class="button">View Dashboard</a>
            <a href="${process.env.API_BASE_URL}/budgets/${budget.id}/edit" class="button">Adjust Budget</a>
          </p>

          <div class="footer">
            <p>This is an automated alert from Budget Alert Bot for QuickBooks Online</p>
            <p>You received this because you set up budget monitoring for this account</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  private buildDigestHtml(budgetStatuses: BudgetStatus[]): string {
    const warningBudgets = budgetStatuses.filter(b => b.status === 'warning' || b.status === 'over');
    const okBudgets = budgetStatuses.filter(b => b.status === 'ok');

    const buildBudgetRow = (bs: BudgetStatus) => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #e0e0e0;">
          ${bs.status === 'over' ? '🚨' : bs.status === 'warning' ? '⚠️' : '✅'}
          ${bs.budget.name}
        </td>
        <td style="padding: 10px; border-bottom: 1px solid #e0e0e0;">$${bs.actual_amount.toFixed(2)}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e0e0e0;">$${bs.budget_amount.toFixed(2)}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e0e0e0; font-weight: bold; color: ${bs.status === 'over' ? '#e74c3c' : bs.status === 'warning' ? '#f39c12' : '#27ae60'}">
          ${bs.utilization_pct.toFixed(1)}%
        </td>
      </tr>
    `;

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 700px; margin: 0 auto; padding: 20px; }
          .header { background: #f4f4f4; padding: 20px; border-radius: 5px; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          th { background: #3498db; color: white; padding: 12px; text-align: left; }
          .section-title { margin-top: 30px; margin-bottom: 10px; color: #2c3e50; }
          .footer { text-align: center; color: #777; font-size: 12px; margin-top: 30px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2>📊 Weekly Budget Health Digest</h2>
            <p>Here's your budget overview for the week</p>
          </div>

          ${warningBudgets.length > 0 ? `
          <h3 class="section-title">⚠️ Budgets Needing Attention (${warningBudgets.length})</h3>
          <table>
            <thead>
              <tr>
                <th>Budget</th>
                <th>Actual</th>
                <th>Budget</th>
                <th>Utilization</th>
              </tr>
            </thead>
            <tbody>
              ${warningBudgets.map(buildBudgetRow).join('')}
            </tbody>
          </table>
          ` : ''}

          ${okBudgets.length > 0 ? `
          <h3 class="section-title">✅ Budgets On Track (${okBudgets.length})</h3>
          <table>
            <thead>
              <tr>
                <th>Budget</th>
                <th>Actual</th>
                <th>Budget</th>
                <th>Utilization</th>
              </tr>
            </thead>
            <tbody>
              ${okBudgets.map(buildBudgetRow).join('')}
            </tbody>
          </table>
          ` : ''}

          <div class="footer">
            <p>Budget Alert Bot for QuickBooks Online</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}

export default new EmailService();
