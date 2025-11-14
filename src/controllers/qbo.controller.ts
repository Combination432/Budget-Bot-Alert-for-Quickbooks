import { Response } from 'express';
import qboService from '../services/qbo.service';
import { AuthRequest } from '../middleware/auth';
import logger from '../config/logger';

export class QBOController {
  async connect(req: AuthRequest, res: Response) {
    try {
      const authUri = qboService.getAuthUri();
      res.json({ authUri });
    } catch (error: any) {
      logger.error('QBO connect controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async callback(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const url = req.url;
      const result = await qboService.handleCallback(
        `${req.protocol}://${req.get('host')}${url}`,
        req.user.organizationId
      );

      // Redirect to frontend success page
      res.redirect(`${process.env.API_BASE_URL}/settings?qbo=connected`);
    } catch (error: any) {
      logger.error('QBO callback controller error:', error);
      res.redirect(`${process.env.API_BASE_URL}/settings?qbo=error`);
    }
  }

  async status(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const connection = await qboService.getConnection(req.user.organizationId);

      if (!connection) {
        return res.json({ connected: false });
      }

      res.json({
        connected: true,
        companyName: connection.qbo_company_name,
        lastSynced: connection.last_synced_at,
        status: connection.status,
      });
    } catch (error: any) {
      logger.error('QBO status controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async sync(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const result = await qboService.syncAccountsAndClasses(req.user.organizationId);

      res.json(result);
    } catch (error: any) {
      logger.error('QBO sync controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async disconnect(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      await qboService.disconnect(req.user.organizationId);

      res.json({ success: true });
    } catch (error: any) {
      logger.error('QBO disconnect controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async getAccounts(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const { query } = await import('../config/database');
      const result = await query(
        'SELECT * FROM qbo_accounts WHERE organization_id = $1 AND active = true ORDER BY name',
        [req.user.organizationId]
      );

      res.json(result.rows);
    } catch (error: any) {
      logger.error('Get accounts controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async getClasses(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const { query } = await import('../config/database');
      const result = await query(
        'SELECT * FROM qbo_classes WHERE organization_id = $1 AND active = true ORDER BY name',
        [req.user.organizationId]
      );

      res.json(result.rows);
    } catch (error: any) {
      logger.error('Get classes controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }
}

export default new QBOController();
