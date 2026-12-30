import { Request, Response } from 'express';
import { AuthenticatedRequest, completeMockTour } from './auth.middleware';
import { AuthRepository } from './auth.repository';
import { authService } from './auth.service';
import { AuthSerializer } from './auth.serializer';
import { logger } from '../../config/logger';

export class AuthController {
  
  static async register(req: Request, res: Response) {
    try {
      const { email, password } = req.body;
      
      await authService.register(email, password, req);
      
      res.status(200).json(
        AuthSerializer.success(null, 'Registration pending. Please check your email for the verification code.')
      );
    } catch (error: any) {
      if (error.message === 'Email already in use') {
        res.status(409).json({ success: false, error: error.message, code: 'AUTH_DUPLICATE_EMAIL' });
      } else {
        res.status(400).json({ success: false, error: error.message, code: 'AUTH_REGISTRATION_FAILED' });
      }
    }
  }

  /**
   * Get the current authenticated user context and latest permissions.
   * Useful for realtime syncing of custom permissions.
   */
  static async me(req: Request, res: Response) {
    try {
      const authReq = req as any;
      res.status(200).json(
        AuthSerializer.success({
          user: authReq.user,
          permissions: Array.from(authReq.permissions || [])
        }, 'Current user context retrieved')
      );
    } catch (error: any) {
      res.status(500).json({ success: false, error: 'Internal server error', code: 'AUTH_INTERNAL_ERROR' });
    }
  }

  /**
   * Remember that the current user has finished or skipped the welcome tour.
   */
  static async completeTour(req: Request, res: Response) {
    try {
      const authReq = req as any;
      const completedAt = new Date();
      if (authReq.mockToken) {
        completeMockTour(authReq.mockToken, completedAt);
      } else {
        await AuthRepository.markTourCompleted(authReq.user.id, completedAt);
      }
      res.status(200).json(AuthSerializer.success({ tour_completed_at: completedAt }, 'Tour completed.'));
    } catch (error: any) {
      logger.error('Complete Tour Error', error);
      res.status(500).json({ success: false, error: 'Internal server error', code: 'AUTH_INTERNAL_ERROR' });
    }
  }

  static async verifyOtp(req: Request, res: Response) {
    try {
      const { email, otpCode } = req.body;
      
      const result = await authService.verifyOtp(email, otpCode, req);
      if (result.pending) {
        return res.status(200).json(
          AuthSerializer.success(
            { pending_approval: true },
            'Email verified. An administrator needs to approve your account before you can sign in.'
          )
        );
      }
      const { access_token, refresh_token, user } = result;
      
      res.status(200).json(
        AuthSerializer.success({
          access_token,
          refresh_token,
          user: AuthSerializer.serializeUser(user),
        }, 'Email verified successfully.')
      );
    } catch (error: any) {
      if (error.message.includes('expired') || error.message.includes('Invalid') || error.message.includes('failed attempts') || error.message.includes('already')) {
        res.status(400).json({ success: false, error: error.message, code: 'AUTH_INVALID_OTP' });
      } else {
        logger.error('Verify OTP Error', error);
        res.status(500).json({ success: false, error: 'Internal server error', code: 'AUTH_INTERNAL_ERROR' });
      }
    }
  }

  static async resendOtp(req: Request, res: Response) {
    try {
      const { email } = req.body;
      
      await authService.resendOtp(email, req);
      
      res.status(200).json(
        AuthSerializer.success(null, 'If the email exists, a new verification code has been sent.')
      );
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message, code: 'AUTH_RESEND_FAILED' });
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const { idToken } = req.body;
      
      const { access_token, refresh_token, user } = await authService.login(idToken, req);
      
      res.status(200).json(
        AuthSerializer.success({
          access_token,
          refresh_token,
          user: AuthSerializer.serializeUser(user),
        }, 'Login successful.')
      );
    } catch (error: any) {
      const msg = error.message;
      if (msg.includes('Invalid or expired identity token') || msg.includes('Account not found')) {
        res.status(401).json({ success: false, error: msg, code: 'AUTH_UNAUTHORIZED' });
      } else if (/pending|suspended/i.test(msg)) {
        res.status(403).json({ success: false, error: msg, code: 'AUTH_FORBIDDEN' });
      } else {
        logger.error('Login Error', error);
        res.status(500).json({ success: false, error: 'Internal server error', code: 'AUTH_INTERNAL_ERROR' });
      }
    }
  }

  static async refresh(req: Request, res: Response) {
    try {
      const { refresh_token } = req.body;
      const { access_token, refresh_token: new_refresh_token } = await authService.refresh(refresh_token, req);
      
      res.status(200).json(
        AuthSerializer.success({
          access_token,
          refresh_token: new_refresh_token,
        }, 'Token refreshed.')
      );
    } catch (error: any) {
      if (error.message.includes('Security alert')) {
        res.status(403).json({ success: false, error: error.message, code: 'AUTH_REPLAY_DETECTED' });
      } else if (error.message.includes('suspended') || error.message.includes('expired')) {
        res.status(403).json({ success: false, error: error.message, code: 'AUTH_SESSION_EXPIRED' });
      } else {
        res.status(401).json({ success: false, error: 'Invalid refresh token.', code: 'AUTH_UNAUTHORIZED' });
      }
    }
  }

  static async logout(req: Request, res: Response) {
    try {
      const { refresh_token } = req.body;
      await authService.logout(refresh_token, req);
      res.status(200).json(AuthSerializer.success(null, 'Logged out successfully.'));
    } catch (error) {
      res.status(500).json({ success: false, error: 'Internal server error', code: 'AUTH_INTERNAL_ERROR' });
    }
  }

  static async logoutAll(req: Request, res: Response) {
    try {
      const authReq = req as AuthenticatedRequest;
      await authService.logoutAll(authReq.user.id, req);
      res.status(200).json(AuthSerializer.success(null, 'All sessions logged out successfully.'));
    } catch (error) {
      res.status(401).json({ success: false, error: 'Unauthorized', code: 'AUTH_UNAUTHORIZED' });
    }
  }

  // ==========================================
  // Forgot / Reset Password (Commit 2B-4)
  // ==========================================

  static async forgotPassword(req: Request, res: Response) {
    try {
      const { email } = req.body;
      await authService.forgotPassword(email, req);
      // Always return success to prevent email enumeration
      res.status(200).json(AuthSerializer.success(null, 'If the email exists, a password reset link has been sent.'));
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message, code: 'AUTH_FORGOT_PASSWORD_FAILED' });
    }
  }

  static async resetPassword(req: Request, res: Response) {
    try {
      const { email, code, newPassword } = req.body;
      await authService.resetPassword(email, code, newPassword, req);
      res.status(200).json(AuthSerializer.success(null, 'Password has been successfully reset.'));
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message, code: 'AUTH_INVALID_OTP' });
    }
  }

  // ==========================================
  // Social Login (Commit 2B-4)
  // ==========================================

  static async socialLogin(req: Request, res: Response) {
    try {
      const { idToken } = req.body;
      const { access_token, refresh_token, user } = await authService.socialLogin(idToken, req);
      
      res.status(200).json(
        AuthSerializer.success({
          access_token,
          refresh_token,
          user: AuthSerializer.serializeUser(user),
        }, 'Social login successful.')
      );
    } catch (error: any) {
      const msg = error.message;
      if (msg.includes('Invalid or expired identity token')) {
        res.status(401).json({ success: false, error: msg, code: 'AUTH_UNAUTHORIZED' });
      } else if (/pending|suspended|inactive/i.test(msg)) {
        res.status(403).json({ success: false, error: msg, code: 'AUTH_FORBIDDEN' });
      } else {
        logger.error('Social Login Error', error);
        res.status(500).json({ success: false, error: 'Internal server error: ' + msg, code: 'AUTH_INTERNAL_ERROR' });
      }
    }
  }
}
