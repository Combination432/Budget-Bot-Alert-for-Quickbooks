import OAuthClient from 'intuit-oauth';
import axios from 'axios';
import { query } from '../config/database';
import { QBOConnection, QBOAccount, QBOClass } from '../types';
import { ApiError } from '../middleware/errorHandler';
import logger from '../config/logger';

export class QBOService {
  private oauthClient: OAuthClient;

  constructor() {
    this.oauthClient = new OAuthClient({
      clientId: process.env.QBO_CLIENT_ID || '',
      clientSecret: process.env.QBO_CLIENT_SECRET || '',
      environment: (process.env.QBO_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
      redirectUri: process.env.QBO_REDIRECT_URI || 'http://localhost:3000/api/qbo/callback',
    });
  }

  getAuthUri() {
    return this.oauthClient.authorizeUri({
      scope: [OAuthClient.scopes.Accounting, OAuthClient.scopes.OpenId],
      state: 'testState',
    });
  }

  async handleCallback(url: string, organizationId: number) {
    try {
      const authResponse = await this.oauthClient.createToken(url);
      const token = authResponse.getJson();

      // Get company info
      const realmId = token.realmId;
      const companyInfo = await this.getCompanyInfo(token.access_token, realmId);

      // Store or update connection
      const existingConnection = await query(
        'SELECT id FROM qbo_connections WHERE organization_id = $1',
        [organizationId]
      );

      if (existingConnection.rows.length > 0) {
        // Update existing
        await query(
          `UPDATE qbo_connections
           SET access_token = $1, refresh_token = $2, token_expiry = $3,
               qbo_company_id = $4, qbo_company_name = $5, realm_id = $6,
               status = 'active', updated_at = CURRENT_TIMESTAMP
           WHERE organization_id = $7`,
          [
            token.access_token,
            token.refresh_token,
            new Date(Date.now() + token.expires_in * 1000),
            realmId,
            companyInfo.CompanyName,
            realmId,
            organizationId,
          ]
        );
      } else {
        // Insert new
        await query(
          `INSERT INTO qbo_connections
           (organization_id, qbo_company_id, qbo_company_name, access_token, refresh_token, token_expiry, realm_id, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')`,
          [
            organizationId,
            realmId,
            companyInfo.CompanyName,
            token.access_token,
            token.refresh_token,
            new Date(Date.now() + token.expires_in * 1000),
            realmId,
          ]
        );
      }

      // Sync accounts and classes
      await this.syncAccountsAndClasses(organizationId);

      logger.info('QBO connection established', { organizationId, realmId });

      return { success: true, companyName: companyInfo.CompanyName };
    } catch (error) {
      logger.error('QBO callback error:', error);
      throw new ApiError(500, 'Failed to connect to QuickBooks');
    }
  }

  async getConnection(organizationId: number): Promise<QBOConnection | null> {
    const result = await query(
      'SELECT * FROM qbo_connections WHERE organization_id = $1',
      [organizationId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return result.rows[0];
  }

  async refreshTokenIfNeeded(connection: QBOConnection): Promise<string> {
    // Check if token is expired or will expire in next 10 minutes
    const expiryTime = new Date(connection.token_expiry).getTime();
    const now = Date.now();

    if (expiryTime - now < 10 * 60 * 1000) {
      try {
        this.oauthClient.setToken({
          access_token: connection.access_token,
          refresh_token: connection.refresh_token,
        });

        const authResponse = await this.oauthClient.refresh();
        const token = authResponse.getJson();

        // Update database
        await query(
          `UPDATE qbo_connections
           SET access_token = $1, refresh_token = $2, token_expiry = $3, updated_at = CURRENT_TIMESTAMP
           WHERE id = $4`,
          [
            token.access_token,
            token.refresh_token,
            new Date(Date.now() + token.expires_in * 1000),
            connection.id,
          ]
        );

        logger.info('QBO token refreshed', { connectionId: connection.id });

        return token.access_token;
      } catch (error) {
        logger.error('Token refresh error:', error);
        throw new ApiError(401, 'Failed to refresh QuickBooks token');
      }
    }

    return connection.access_token;
  }

  async syncAccountsAndClasses(organizationId: number) {
    const connection = await this.getConnection(organizationId);
    if (!connection) {
      throw new ApiError(404, 'QuickBooks not connected');
    }

    const accessToken = await this.refreshTokenIfNeeded(connection);

    // Sync Chart of Accounts
    const accounts = await this.fetchAccounts(accessToken, connection.realm_id);
    await this.saveAccounts(organizationId, accounts);

    // Sync Classes
    const classes = await this.fetchClasses(accessToken, connection.realm_id);
    await this.saveClasses(organizationId, classes);

    // Update last synced time
    await query(
      'UPDATE qbo_connections SET last_synced_at = CURRENT_TIMESTAMP WHERE id = $1',
      [connection.id]
    );

    logger.info('QBO data synced', { organizationId });

    return { accountsCount: accounts.length, classesCount: classes.length };
  }

  private async getCompanyInfo(accessToken: string, realmId: string) {
    const url = `${this.getBaseUrl()}/v3/company/${realmId}/companyinfo/${realmId}`;
    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });

    return response.data.CompanyInfo;
  }

  private async fetchAccounts(accessToken: string, realmId: string) {
    const url = `${this.getBaseUrl()}/v3/company/${realmId}/query?query=SELECT * FROM Account MAXRESULTS 1000`;
    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });

    return response.data.QueryResponse?.Account || [];
  }

  private async fetchClasses(accessToken: string, realmId: string) {
    const url = `${this.getBaseUrl()}/v3/company/${realmId}/query?query=SELECT * FROM Class MAXRESULTS 1000`;
    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });

    return response.data.QueryResponse?.Class || [];
  }

  private async saveAccounts(organizationId: number, accounts: any[]) {
    for (const account of accounts) {
      await query(
        `INSERT INTO qbo_accounts (organization_id, qbo_account_id, name, account_type, account_sub_type, active)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (organization_id, qbo_account_id)
         DO UPDATE SET name = $3, account_type = $4, account_sub_type = $5, active = $6, updated_at = CURRENT_TIMESTAMP`,
        [
          organizationId,
          account.Id,
          account.Name,
          account.AccountType,
          account.AccountSubType || '',
          account.Active,
        ]
      );
    }
  }

  private async saveClasses(organizationId: number, classes: any[]) {
    for (const cls of classes) {
      await query(
        `INSERT INTO qbo_classes (organization_id, qbo_class_id, name, active)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (organization_id, qbo_class_id)
         DO UPDATE SET name = $3, active = $4, updated_at = CURRENT_TIMESTAMP`,
        [organizationId, cls.Id, cls.Name, cls.Active]
      );
    }
  }

  async fetchProfitAndLoss(
    organizationId: number,
    startDate: string,
    endDate: string,
    accountId?: string,
    classId?: string
  ) {
    const connection = await this.getConnection(organizationId);
    if (!connection) {
      throw new ApiError(404, 'QuickBooks not connected');
    }

    const accessToken = await this.refreshTokenIfNeeded(connection);

    let url = `${this.getBaseUrl()}/v3/company/${connection.realm_id}/reports/ProfitAndLoss?start_date=${startDate}&end_date=${endDate}`;

    if (accountId) {
      url += `&account=${accountId}`;
    }

    if (classId) {
      url += `&class=${classId}`;
    }

    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });

    return response.data;
  }

  private getBaseUrl(): string {
    return process.env.QBO_ENVIRONMENT === 'production'
      ? 'https://quickbooks.api.intuit.com'
      : 'https://sandbox-quickbooks.api.intuit.com';
  }

  async disconnect(organizationId: number) {
    await query(
      'UPDATE qbo_connections SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE organization_id = $2',
      ['disconnected', organizationId]
    );

    logger.info('QBO disconnected', { organizationId });
  }
}

export default new QBOService();
