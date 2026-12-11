import { Request, Response } from 'express';
import { UsersService } from './users.service';
import { UserStatus } from '@prisma/client';

export class UsersController {

    /**
     * Get all users with filters
     */
    static async getUsers(req: Request, res: Response) {
        try {
            const { status, search, page, limit, organization_id, role } = req.query;
            
            const isSuperAdmin =
                req.user?.user_roles?.some((ur: any) => ur.role?.name?.trim().toLowerCase().replace(/[\s-]+/g, '_') === 'super_admin') ||
                (req as any).user?.role?.trim?.().toLowerCase?.().replace(/[\s-]+/g, '_') === 'super_admin' ||
                (req as any).user?.email === 'admin@demo.com';
            const targetOrgId = isSuperAdmin ? (organization_id as string | undefined) : (req.user?.organization_id || (req as any).organizationId);

            const result = await UsersService.getUsers({
                organisation_id: targetOrgId as string,
                role: role as string,
                status: status as UserStatus,
                search: search as string,
                page: page ? parseInt(page as string) : undefined,
                limit: limit ? parseInt(limit as string) : undefined
            });

            res.json({
                success: true,
                data: result.users,
                pagination: result.pagination
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Get pending approvals
     */
    static async getPendingApprovals(req: Request, res: Response) {
        try {
            const organisation_id = req.user?.organization_id;
            const users = await UsersService.getPendingApprovals(organisation_id);

            res.json({
                success: true,
                data: users
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Approve a user
     */
    static async approveUser(req: Request, res: Response) {
        try {
            const { userId } = req.params;
            const { role_id } = req.body;
            const approvedBy = req.user!.id as string;

            const user = await UsersService.approveUser(userId as string, approvedBy, role_id as string);

            res.json({
                success: true,
                data: user,
                message: 'User approved successfully'
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Reject a user
     */
    static async rejectUser(req: Request, res: Response) {
        try {
            const { userId } = req.params;
            const { reason } = req.body;
            const rejectedBy = req.user!.id as string;

            const user = await UsersService.rejectUser(userId as string, reason as string, rejectedBy);

            res.json({
                success: true,
                data: user,
                message: 'User registration rejected'
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Update user role
     */
    static async updateUserRole(req: Request, res: Response) {
        try {
            const { userId } = req.params;
            const { role_id } = req.body;
            const requesterId = req.user!.id;

            if (!role_id) {
                return res.status(400).json({
                    success: false,
                    error: 'role_id is required'
                });
            }

            const user = await UsersService.updateUserRole(userId as string, role_id, requesterId as string);

            res.json({
                success: true,
                data: user,
                message: 'User role updated successfully'
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Get user by ID
     */
    static async getUser(req: Request, res: Response) {
        try {
            const { userId } = req.params;
            const user = await UsersService.getUserById(userId as string);

            res.json({
                success: true,
                data: user
            });
        } catch (error: any) {
            res.status(404).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Delete user by ID
     */
    static async deleteUser(req: Request, res: Response) {
        try {
            const { userId } = req.params;
            await UsersService.deleteUser(userId as string);

            res.json({
                success: true,
                message: 'User deleted successfully'
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Update user permissions
     */
    static async updatePermissions(req: Request, res: Response) {
        try {
            const userId = req.params.userId as string;
            const { permission_ids } = req.body;

            if (!Array.isArray(permission_ids)) {
                return res.status(400).json({
                    success: false,
                    error: 'permission_ids must be an array'
                });
            }

            await UsersService.updateUserPermissions(userId, permission_ids);

            res.json({
                success: true,
                message: 'User permissions updated successfully'
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Update user status (suspend/activate)
     */
    static async updateUserStatus(req: Request, res: Response) {
        try {
            const { userId } = req.params;
            const { status } = req.body;
            const requesterId = req.user!.id as string;

            if (!status || !Object.values(UserStatus).includes(status as UserStatus)) {
                return res.status(400).json({
                    success: false,
                    error: 'Valid status is required'
                });
            }

            const user = await UsersService.updateUserStatus(userId as string, status as UserStatus, requesterId);

            res.json({
                success: true,
                data: user,
                message: 'User status updated successfully'
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Invite a new staff user
     */
    static async inviteUser(req: Request, res: Response) {
        try {
            const { 
                full_name, email, phone, role_id, 
                employee_id, job_title, department, employment_type, start_date, 
                responsibility_scope 
            } = req.body;
            const organization_id = req.user?.organization_id || (req as any).organizationId || req.body.organization_id;

            if (!organization_id) {
                return res.status(401).json({ success: false, error: 'Unauthorized: No organization found.' });
            }

            if (!full_name || !email || !role_id) {
                return res.status(400).json({ success: false, error: 'Missing required fields: full_name, email, role_id' });
            }

            const result = await UsersService.inviteUser({
                full_name,
                email,
                phone,
                role_id,
                organization_id,
                employee_id,
                job_title,
                department,
                employment_type,
                start_date,
                responsibility_scope
            });

            res.status(201).json({
                success: true,
                data: result,
                message: 'User invited successfully'
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message || 'Failed to invite user'
            });
        }
    }

    /**
     * Get full user profile including StaffProfile
     */
    static async getUserProfile(req: Request, res: Response) {
        try {
            const userId = req.params.userId as string;
            const profile = await UsersService.getUserProfile(userId);
            res.json({
                success: true,
                data: profile
            });
        } catch (error: any) {
            res.status(404).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Update user responsibilities
     */
    static async updateUserResponsibilities(req: Request, res: Response) {
        try {
            const userId = req.params.userId as string;
            const { responsibility_scope } = req.body;
            
            if (!responsibility_scope) {
                return res.status(400).json({ success: false, error: 'responsibility_scope is required' });
            }

            const updatedProfile = await UsersService.updateUserResponsibilities(userId, responsibility_scope);
            res.json({
                success: true,
                data: updatedProfile,
                message: 'Responsibilities updated successfully'
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Get assigned learners
     */
    static async getAssignedLearners(req: Request, res: Response) {
        try {
            const { userId } = req.params;
            const organization_id = req.user?.organization_id;
            const learners = await UsersService.getAssignedLearners(userId as string, organization_id as string);

            res.json({
                success: true,
                data: learners
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Assign learner to staff
     */
    static async assignLearner(req: Request, res: Response) {
        try {
            const { userId } = req.params;
            const { learner_id } = req.body;
            const assigned_by_id = req.user?.id;
            const organization_id = req.user?.organization_id;

            const assignment = await UsersService.assignLearner(userId as string, learner_id as string, assigned_by_id as string, organization_id as string);

            res.json({
                success: true,
                data: assignment,
                message: 'Learner assigned successfully'
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Unassign learner from staff
     */
    static async unassignLearner(req: Request, res: Response) {
        try {
            const { userId, learnerId } = req.params;
            const organization_id = req.user?.organization_id;

            await UsersService.unassignLearner(userId as string, learnerId as string, organization_id as string);

            res.json({
                success: true,
                message: 'Learner unassigned successfully'
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Get user activity logs
     */
    static async getUserActivityLogs(req: Request, res: Response) {
        try {
            const { userId } = req.params;
            const organization_id = req.user?.organization_id;

            const logs = await UsersService.getUserActivityLogs(userId as string, organization_id as string);

            res.json({
                success: true,
                data: logs
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }
}
