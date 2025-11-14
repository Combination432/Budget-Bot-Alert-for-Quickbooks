import { IncomingWebhook } from '@slack/webhook';
import { BudgetStatus } from '../types';
import logger from '../config/logger';

export class SlackService {
  private webhook: IncomingWebhook | null = null;

  constructor() {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (webhookUrl) {
      this.webhook = new IncomingWebhook(webhookUrl);
    }
  }

  async sendBudgetAlert(
    budgetStatus: BudgetStatus,
    threshold: number,
    customWebhookUrl?: string
  ): Promise<void> {
    try {
      const webhook = customWebhookUrl
        ? new IncomingWebhook(customWebhookUrl)
        : this.webhook;

      if (!webhook) {
        throw new Error('Slack webhook not configured');
      }

      const message = this.buildAlertMessage(budgetStatus, threshold);

      await webhook.send(message);

      logger.info('Budget alert sent to Slack', {
        budgetId: budgetStatus.budget.id,
        threshold,
      });
    } catch (error) {
      logger.error('Slack send error:', error);
      throw error;
    }
  }

  async sendWeeklyDigest(
    budgetStatuses: BudgetStatus[],
    customWebhookUrl?: string
  ): Promise<void> {
    try {
      const webhook = customWebhookUrl
        ? new IncomingWebhook(customWebhookUrl)
        : this.webhook;

      if (!webhook) {
        throw new Error('Slack webhook not configured');
      }

      const message = this.buildDigestMessage(budgetStatuses);

      await webhook.send(message);

      logger.info('Weekly digest sent to Slack');
    } catch (error) {
      logger.error('Slack digest send error:', error);
      throw error;
    }
  }

  private buildAlertMessage(budgetStatus: BudgetStatus, threshold: number) {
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
    const color = utilization_pct >= 100 ? 'danger' : 'warning';

    return {
      text: `${statusEmoji} Budget Alert: ${budget.name}`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `${statusEmoji} Budget Alert: ${budget.name}`,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Spend on ${account_name || budget.qbo_account_id} is at ${utilization_pct.toFixed(1)}% of monthly budget and it's only ${monthName} ${dayOfMonth}.*`,
          },
        },
        {
          type: 'section',
          fields: [
            {
              type: 'mrkdwn',
              text: `*Account:*\n${account_name || budget.qbo_account_id}`,
            },
            {
              type: 'mrkdwn',
              text: `*Monthly Budget:*\n$${budget_amount.toFixed(2)}`,
            },
            {
              type: 'mrkdwn',
              text: `*Actual Spend (MTD):*\n$${actual_amount.toFixed(2)}`,
            },
            {
              type: 'mrkdwn',
              text: `*Utilization:*\n${utilization_pct.toFixed(1)}%`,
            },
            {
              type: 'mrkdwn',
              text: `*Month Progress:*\n${month_progress_pct.toFixed(0)}%`,
            },
          ],
        },
        ...(class_name ? [{
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Class/Department:* ${class_name}`,
          },
        }] : []),
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: 'View Dashboard',
              },
              url: `${process.env.API_BASE_URL}/dashboard`,
            },
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: 'Adjust Budget',
              },
              url: `${process.env.API_BASE_URL}/budgets/${budget.id}/edit`,
            },
          ],
        },
      ],
    };
  }

  private buildDigestMessage(budgetStatuses: BudgetStatus[]) {
    const warningBudgets = budgetStatuses.filter(b => b.status === 'warning' || b.status === 'over');
    const okBudgets = budgetStatuses.filter(b => b.status === 'ok');

    const buildBudgetLine = (bs: BudgetStatus) => {
      const emoji = bs.status === 'over' ? '🚨' : bs.status === 'warning' ? '⚠️' : '✅';
      return `${emoji} *${bs.budget.name}*: $${bs.actual_amount.toFixed(0)} / $${bs.budget_amount.toFixed(0)} (${bs.utilization_pct.toFixed(1)}%)`;
    };

    return {
      text: '📊 Weekly Budget Health Digest',
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: '📊 Weekly Budget Health Digest',
          },
        },
        ...(warningBudgets.length > 0 ? [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*⚠️ Budgets Needing Attention (${warningBudgets.length})*\n${warningBudgets.map(buildBudgetLine).join('\n')}`,
            },
          },
        ] : []),
        ...(okBudgets.length > 0 ? [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*✅ Budgets On Track (${okBudgets.length})*\n${okBudgets.slice(0, 5).map(buildBudgetLine).join('\n')}${okBudgets.length > 5 ? `\n_...and ${okBudgets.length - 5} more_` : ''}`,
            },
          },
        ] : []),
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: 'View Full Dashboard',
              },
              url: `${process.env.API_BASE_URL}/dashboard`,
            },
          ],
        },
      ],
    };
  }

  isConfigured(): boolean {
    return this.webhook !== null || !!process.env.SLACK_WEBHOOK_URL;
  }
}

export default new SlackService();
