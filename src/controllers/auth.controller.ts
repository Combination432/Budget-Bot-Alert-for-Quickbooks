import { Request, Response } from 'express';
import authService from '../services/auth.service';
import { AuthRequest } from '../middleware/auth';
import logger from '../config/logger';

export class AuthController {
  async register(req: Request, res: Response) {
    try {
      const { email, password, organizationName } = req.body;

      if (!email || !password || !organizationName) {
        return res.status(400).json({
          error: 'Email, password, and organization name are required',
        });
      }

      const result = await authService.register(email, password, organizationName);

      res.status(201).json(result);
    } catch (error: any) {
      logger.error('Register controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const result = await authService.login(email, password);

      res.json(result);
    } catch (error: any) {
      logger.error('Login controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }

  async me(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const user = await authService.getUserById(req.user.id);

      res.json({
        user: {
          id: user.id,
          email: user.email,
        },
        organizationId: req.user.organizationId,
      });
    } catch (error: any) {
      logger.error('Me controller error:', error);
      res.status(error.status || 500).json({ error: error.message });
    }
  }
}

export default new AuthController();
