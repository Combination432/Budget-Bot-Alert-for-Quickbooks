import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/database';
import { User, Organization } from '../types';
import { ApiError } from '../middleware/errorHandler';
import logger from '../config/logger';

export class AuthService {
  async register(email: string, password: string, organizationName: string) {
    try {
      // Check if user exists
      const existingUser = await query(
        'SELECT id FROM users WHERE email = $1',
        [email]
      );

      if (existingUser.rows.length > 0) {
        throw new ApiError(400, 'User already exists');
      }

      // Hash password
      const password_hash = await bcrypt.hash(password, 10);

      // Start transaction
      const client = await query('BEGIN', []);

      try {
        // Create user
        const userResult = await query(
          'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, created_at',
          [email, password_hash]
        );

        const user = userResult.rows[0];

        // Create organization
        const orgResult = await query(
          'INSERT INTO organizations (name, owner_user_id) VALUES ($1, $2) RETURNING id, name',
          [organizationName, user.id]
        );

        const organization = orgResult.rows[0];

        // Link user to organization
        await query(
          'INSERT INTO user_organizations (user_id, organization_id, role) VALUES ($1, $2, $3)',
          [user.id, organization.id, 'owner']
        );

        await query('COMMIT', []);

        // Generate JWT
        const token = this.generateToken(user.id, email, organization.id);

        logger.info('User registered', { userId: user.id, email });

        return {
          user: {
            id: user.id,
            email: user.email,
          },
          organization: {
            id: organization.id,
            name: organization.name,
          },
          token,
        };
      } catch (error) {
        await query('ROLLBACK', []);
        throw error;
      }
    } catch (error) {
      logger.error('Registration error:', error);
      throw error;
    }
  }

  async login(email: string, password: string) {
    try {
      // Get user with organization
      const result = await query(
        `SELECT u.id, u.email, u.password_hash, o.id as org_id, o.name as org_name
         FROM users u
         JOIN user_organizations uo ON u.id = uo.user_id
         JOIN organizations o ON uo.organization_id = o.id
         WHERE u.email = $1
         LIMIT 1`,
        [email]
      );

      if (result.rows.length === 0) {
        throw new ApiError(401, 'Invalid credentials');
      }

      const user = result.rows[0];

      // Verify password
      const validPassword = await bcrypt.compare(password, user.password_hash);

      if (!validPassword) {
        throw new ApiError(401, 'Invalid credentials');
      }

      // Generate JWT
      const token = this.generateToken(user.id, user.email, user.org_id);

      logger.info('User logged in', { userId: user.id, email });

      return {
        user: {
          id: user.id,
          email: user.email,
        },
        organization: {
          id: user.org_id,
          name: user.org_name,
        },
        token,
      };
    } catch (error) {
      logger.error('Login error:', error);
      throw error;
    }
  }

  private generateToken(userId: number, email: string, organizationId: number): string {
    return jwt.sign(
      { userId, email, organizationId },
      process.env.JWT_SECRET || 'default-secret',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
  }

  async getUserById(userId: number) {
    const result = await query(
      'SELECT id, email, created_at FROM users WHERE id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      throw new ApiError(404, 'User not found');
    }

    return result.rows[0];
  }
}

export default new AuthService();
