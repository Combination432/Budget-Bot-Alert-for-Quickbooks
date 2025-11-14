import { query } from '../config/database';
import budgetService from '../services/budget.service';
import emailService from '../services/email.service';
import slackService from '../services/slack.service';
import logger from '../config/logger';
import { BudgetStatus } from '../types';

export class NightlyBudgetCheck {
  async run() {
    logger.info('Starting nightly budget check job');

    try {
      // Get all active organizations with QBO connections
      const orgsResult = await query(
        `SELECT DISTINCT o.id, o.name, o.default_notification_emails
         FROM organizations o
         INNER JOIN qbo_connections qc ON o.id = qc.organization_id
         WHERE qc.status = 'active'`
      );

      const organizations = orgsResult.rows;
      logger.info(`Processing ${organizations.length} organizations`);

      for (const org of organizations) {
        try {
          await this.checkOrganizationBudgets(org.id, org.default_notification_emails);
        } catch (error) {
          logger.error(`Error checking budgets for org ${org.id}:`, error);
          // Continue with next org
        }
      }

      logger.info('Nightly budget check job completed successfully');
    } catch (error) {
      logger.error('Nightly budget check job failed:', error);
      throw error;
    }
  }

  private async checkOrganizationBudgets(organizationId: number, defaultEmails: string[]) {
    logger.info(`Checking budgets for organization ${organizationId}`);

    // Get all budget statuses
    const budgetStatuses = await budgetService.getBudgetStatus(organizationId);

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    for (const budgetStatus of budgetStatuses) {
      await this.checkAndAlertBudget(budgetStatus, year, month, defaultEmails);
    }
  }

  private async checkAndAlertBudget(
    budgetStatus: BudgetStatus,
    year: number,
    month: number,
    defaultEmails: string[]
  ) {
    const { budget, utilization_pct } = budgetStatus;

    // Check each threshold
    for (const threshold of budget.alert_thresholds) {
      // Check if utilization exceeds threshold
      if (utilization_pct >= threshold) {
        // Check if we've already sent an alert for this threshold this month
        const alreadySent = await this.hasAlertBeenSent(
          budget.id,
          year,
          month,
          threshold
        );

        if (!alreadySent) {
          // Send alerts
          await this.sendAlerts(budgetStatus, threshold, defaultEmails);

          // Mark alert as sent for each channel
          for (const channel of budget.alert_channels) {
            await this.recordAlertSent(budgetStatus, year, month, threshold, channel);
          }

          logger.info('Budget alert sent', {
            budgetId: budget.id,
            threshold,
            utilizationPct: utilization_pct,
          });
        }
      }
    }
  }

  private async hasAlertBeenSent(
    budgetId: number,
    year: number,
    month: number,
    threshold: number
  ): Promise<boolean> {
    const result = await query(
      `SELECT id FROM alert_events
       WHERE budget_id = $1 AND year = $2 AND month = $3 AND threshold_pct = $4
       LIMIT 1`,
      [budgetId, year, month, threshold]
    );

    return result.rows.length > 0;
  }

  private async sendAlerts(
    budgetStatus: BudgetStatus,
    threshold: number,
    defaultEmails: string[]
  ) {
    const { budget } = budgetStatus;

    // Send email alerts
    if (budget.alert_channels.includes('email')) {
      try {
        const emails = defaultEmails.length > 0 ? defaultEmails : [];

        if (emails.length > 0) {
          await emailService.sendBudgetAlert(emails, budgetStatus, threshold);
        } else {
          logger.warn('No email addresses configured for alerts', {
            budgetId: budget.id,
          });
        }
      } catch (error) {
        logger.error('Failed to send email alert:', error);
      }
    }

    // Send Slack alerts
    if (budget.alert_channels.includes('slack')) {
      try {
        if (slackService.isConfigured()) {
          await slackService.sendBudgetAlert(budgetStatus, threshold);
        } else {
          logger.warn('Slack not configured', { budgetId: budget.id });
        }
      } catch (error) {
        logger.error('Failed to send Slack alert:', error);
      }
    }
  }

  private async recordAlertSent(
    budgetStatus: BudgetStatus,
    year: number,
    month: number,
    threshold: number,
    channel: 'email' | 'slack'
  ) {
    const { budget, utilization_pct, actual_amount, budget_amount } = budgetStatus;

    await query(
      `INSERT INTO alert_events
       (budget_id, year, month, threshold_pct, utilization_pct, actual_amount, budget_amount, send_channel)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        budget.id,
        year,
        month,
        threshold,
        utilization_pct,
        actual_amount,
        budget_amount,
        channel,
      ]
    );
  }
}

// Allow running directly or importing
if (require.main === module) {
  const job = new NightlyBudgetCheck();
  job
    .run()
    .then(() => {
      logger.info('Job completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Job failed:', error);
      process.exit(1);
    });
}

export default new NightlyBudgetCheck();
