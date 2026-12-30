import { UserStatus } from '@prisma/client';
import { UsersRepository } from './users.repository';
import { prisma } from '../../config/database';
import bcrypt from 'bcrypt';
import { FirebaseAdminService } from '../../shared/providers/identity/firebase-admin.service';
import { EmailService } from '../../shared/providers/email/email.service';
import { permissionService } from '../auth/permission.service';
import { logger } from '../../config/logger';

export class UsersService {

    /**
     * Get all users with filters
     */
    static async getUsers(filters: {
        organisation_id?: string;
        status?: UserStatus;
        search?: string;
        role?: string;
        page?: number;
        limit?: number;
    }) {
        const { page = 1, limit = 50, ...restFilters } = filters;
        const skip = (page - 1) * limit;

        const result = await UsersRepository.findAll({
            ...restFilters,
            skip,
            take: limit
        });

        const usersWithMetrics = result.users.map((u: any) => {
            const assignedCourses = u.course_enrolments?.length || 0;
            const completedEnrolments = u.course_enrolments?.filter((e: any) => e.status === 'COMPLETED') || [];
            const completedCourses = completedEnrolments.length;

            const certs = u.cpd_certificates || [];
            const certTitles = new Set(
                certs.map((c: any) => (c.title || '').trim().toLowerCase()).filter(Boolean)
            );
            const certCpdHours = certs.reduce((sum: number, c: any) => sum + (Number(c.cpd_hours) || 0), 0);
            const uncertificatedCourseCpd = completedEnrolments.reduce((sum: number, e: any) => {
                const course = e.course;
                if (!course) return sum;
                const certTitle = (course.certificate_title || '').trim().toLowerCase();
                const courseTitle = (course.title || '').trim().toLowerCase();
                if ((certTitle && certTitles.has(certTitle)) || (courseTitle && certTitles.has(courseTitle))) {
                    return sum;
                }
                const hrs =
                    Number(course.cpd_hours) > 0
                        ? Number(course.cpd_hours)
                        : course.duration_minutes > 0
                        ? Number((course.duration_minutes / 60).toFixed(1))
                        : 0;
                return sum + hrs;
            }, 0);

            const cpdHours = Number((certCpdHours + uncertificatedCourseCpd).toFixed(1));
            const complianceScore = assignedCourses > 0 ? Math.round((completedCourses / assignedCourses) * 100) : 100;
            const certificates = certs.length;

            const userCopy = { ...u };
            delete userCopy.course_enrolments;
            delete userCopy.cpd_certificates;

            return {
                ...userCopy,
                metrics: {
                    assignedCourses,
                    completedCourses,
                    cpdHours,
                    complianceScore,
                    certificates
                }
            };
        });

        return {
            users: usersWithMetrics,
            pagination: {
                total: result.total,
                page,
                limit,
                totalPages: Math.ceil(result.total / limit)
            }
        };
    }

    /**
     * Get pending approval users
     */
    static async getPendingApprovals(organisation_id?: string) {
        return UsersRepository.findPendingApprovals(organisation_id);
    }

    /**
     * Approve a user and assign role
     */
    static async approveUser(userId: string, approvedBy: string, roleId?: string) {
        const user = await UsersRepository.findById(userId);

        if (!user) {
            throw new Error('User not found');
        }

        if (user.status !== UserStatus.PENDING_APPROVAL) {
            throw new Error('User is not pending approval');
        }

        return UsersRepository.approveUser(userId, approvedBy, roleId);
    }

    /**
     * Reject a user registration
     */
    static async rejectUser(userId: string, rejectedBy: string, reason?: string) {
        const user = await UsersRepository.findById(userId);

        if (!user) {
            throw new Error('User not found');
        }

        if (user.status !== UserStatus.PENDING_APPROVAL) {
            throw new Error('User is not pending approval');
        }

        return UsersRepository.rejectUser(userId, rejectedBy, reason);
    }

    /**
     * Update user role
     */
    static async updateUserRole(userId: string, roleId: string, requesterId: string) {
        const user = await UsersRepository.findById(userId);

        if (!user) {
            throw new Error('User not found');
        }

        if (user.status !== UserStatus.ACTIVE) {
            throw new Error('Can only update roles for active users');
        }

        const updated = await UsersRepository.updateUserRole(userId, roleId);
        await permissionService.invalidatePermissions(userId);
        return updated;
    }

    /**
     * Get user by ID
     */
    static async getUserById(userId: string) {
        const user = await UsersRepository.findById(userId);

        if (!user) {
            throw new Error('User not found');
        }

        return user;
    }

    /**
     * Delete user by ID
     */
    static async deleteUser(userId: string) {
        const user = await UsersRepository.findById(userId);

        if (!user) {
            throw new Error('User not found');
        }

        const identityProvider = new FirebaseAdminService();
        if (user.email) {
            try {
                await identityProvider.deleteUserByEmail(user.email);
            } catch (error) {
                console.error(`Failed to delete user from Firebase Auth: ${user.email}`, error);
            }
        }

        await prisma.user.update({
            where: { id: userId },
            data: {
                status: UserStatus.INACTIVE,
                deleted_at: new Date()
            }
        });

        return true;
    }

    /**
     * Suspend/Activate user
     */
    static async updateUserStatus(userId: string, status: UserStatus, requesterId: string) {
        const user = await UsersRepository.findById(userId);

        if (!user) {
            throw new Error('User not found');
        }

        if (status === UserStatus.PENDING_APPROVAL) {
            throw new Error('Cannot set status to PENDING_APPROVAL manually');
        }

        return UsersRepository.updateStatus(userId, status);
    }

    /**
     * Invite a new staff user
     */
    static async inviteUser(data: {
        full_name: string;
        email: string;
        phone?: string;
        role_id: string;
        organization_id: string;
        employee_id?: string;
        job_title?: string;
        department?: string;
        employment_type?: string;
        start_date?: Date;
        responsibility_scope?: any;
    }) {
        data = { ...data, email: data.email.trim().toLowerCase() };

        let role = await prisma.role.findUnique({ where: { id: data.role_id } });
        if (role && role.organization_id !== data.organization_id) {
            // Every organisation has its own copy of the roles, so use the matching one
            role = await prisma.role.findFirst({
                where: { name: role.name, organization_id: data.organization_id }
            });
        }
        if (!role) {
            throw new Error('Role not found in this organisation');
        }
        if (role.name === 'super_admin') {
            throw new Error('You cannot assign the Super Admin role.');
        }
        data.role_id = role.id;

        // Checked before the login is touched. Firebase ignores case in emails, so compare the same way
        const existingUser = await prisma.user.findFirst({
            where: { email: { equals: data.email, mode: 'insensitive' } },
            include: { staff_profile: true, user_roles: { include: { role: true } } }
        });
        if (existingUser?.user_roles.some((ur) => ur.role.name === 'super_admin')) {
            throw new Error('This email address belongs to a super admin and cannot be invited.');
        }

        const tempPassword = Math.random().toString(36).slice(-6) + Math.random().toString(36).slice(-4).toUpperCase() + '!';
        const passwordHash = await bcrypt.hash(tempPassword, 10);

        const identityProvider = new FirebaseAdminService();
        let firebaseUid = '';
        try {
            firebaseUid = await identityProvider.createUser(data.email, tempPassword);
        } catch (error: any) {
            if (error.code === 'auth/email-already-exists') {
                try {
                    await identityProvider.deleteUserByEmail(data.email);
                    firebaseUid = await identityProvider.createUser(data.email, tempPassword);
                } catch (delErr) {
                    firebaseUid = 'fb_' + Math.random().toString(36).substring(2, 12);
                }
            } else {
                logger.warn(`Firebase createUser failed for ${data.email}, using local fallback UID`, error);
                firebaseUid = 'fb_' + Math.random().toString(36).substring(2, 12);
            }
        }

        let user;

        if (existingUser) {
            // User already exists in database - update their profile and assign staff role
            user = await prisma.user.update({
                where: { id: existingUser.id },
                data: {
                    full_name: data.full_name,
                    password_hash: passwordHash,
                    firebase_uid: firebaseUid || existingUser.firebase_uid,
                    organization_id: data.organization_id,
                    status: 'ACTIVE',
                    deleted_at: null,
                    phone: data.phone || existingUser.phone,
                    user_roles: {
                        deleteMany: {},
                        create: {
                            role_id: data.role_id
                        }
                    },
                    staff_profile: existingUser.staff_profile ? {
                        update: {
                            organization_id: data.organization_id,
                            employee_id: data.employee_id || existingUser.staff_profile.employee_id,
                            job_title: data.job_title || existingUser.staff_profile.job_title,
                            department: data.department || existingUser.staff_profile.department,
                            employment_type: data.employment_type || existingUser.staff_profile.employment_type,
                            start_date: data.start_date ? new Date(data.start_date) : existingUser.staff_profile.start_date,
                            responsibility_scope: data.responsibility_scope || existingUser.staff_profile.responsibility_scope
                        }
                    } : {
                        create: {
                            organization_id: data.organization_id,
                            employee_id: data.employee_id,
                            job_title: data.job_title,
                            department: data.department,
                            employment_type: data.employment_type,
                            start_date: data.start_date ? new Date(data.start_date) : undefined,
                            responsibility_scope: data.responsibility_scope || {}
                        }
                    }
                },
                include: {
                    user_roles: {
                        include: {
                            role: true
                        }
                    }
                }
            });
        } else {
            user = await prisma.user.create({
                data: {
                    email: data.email,
                    full_name: data.full_name,
                    password_hash: passwordHash,
                    firebase_uid: firebaseUid,
                    organization_id: data.organization_id,
                    status: 'ACTIVE',
                    email_verified: false,
                    phone: data.phone,
                    user_roles: {
                        create: {
                            role_id: data.role_id
                        }
                    },
                    staff_profile: {
                        create: {
                            organization_id: data.organization_id,
                            employee_id: data.employee_id,
                            job_title: data.job_title,
                            department: data.department,
                            employment_type: data.employment_type,
                            start_date: data.start_date ? new Date(data.start_date) : undefined,
                            responsibility_scope: data.responsibility_scope || {}
                        }
                    }
                },
                include: {
                    user_roles: {
                        include: {
                            role: true
                        }
                    }
                }
            });
        }

        await permissionService.invalidatePermissions(user.id);

        // Send Welcome Email
        const org = await prisma.organization.findUnique({ where: { id: data.organization_id } });
        if (org) {
            const emailService = new EmailService();
            await emailService.sendStaffWelcomeEmail(data.email, {
                name: data.full_name.split(' ')[0],
                organization: org.name,
                role: role.name.replace(/_/g, ' ').toUpperCase(),
                temp_password: tempPassword
            }).catch(err => logger.error('Failed to send staff welcome email:', err));
        }

        return {
            user,
            tempPassword
        };
    }

    /**
     * Get full user profile
     */
    static async getUserProfile(userId: string) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                staff_profile: true,
                user_roles: {
                    include: {
                        role: {
                            include: {
                                permissions: {
                                    include: {
                                        permission: true
                                    }
                                }
                            }
                        }
                    }
                },
                user_permissions: {
                    include: {
                        permission: true
                    }
                }
            }
        });

        if (!user) throw new Error('User not found');
        return user;
    }

    /**
     * Update user responsibilities
     */
    static async updateUserResponsibilities(userId: string, responsibility_scope: any) {
        const profile = await prisma.staffProfile.findUnique({
            where: { user_id: userId }
        });

        if (!profile) {
            throw new Error('Staff profile not found for this user');
        }

        return prisma.staffProfile.update({
            where: { user_id: userId },
            data: { responsibility_scope }
        });
    }

    /**
     * Get assigned learners
     */
    static async getAssignedLearners(staffId: string, organizationId: string) {
        const assignments = await prisma.staffLearnerAssignment.findMany({
            where: {
                staff_id: staffId,
                organization_id: organizationId
            },
            include: {
                learner: {
                    select: {
                        id: true,
                        full_name: true,
                        email: true,
                        status: true,
                        avatar_url: true,
                    }
                }
            },
            orderBy: {
                assigned_at: 'desc'
            }
        });

        return assignments.map(a => ({
            assignment_id: a.id,
            assigned_at: a.assigned_at,
            ...a.learner
        }));
    }

    /**
     * Assign learner to staff
     */
    static async assignLearner(staffId: string, learnerId: string, assignedById: string, organizationId: string) {
        // Verify learner exists and belongs to org
        const learner = await prisma.user.findFirst({
            where: { id: learnerId, organization_id: organizationId }
        });
        if (!learner) throw new Error('Learner not found in this organization');

        // Check if already assigned
        const existing = await prisma.staffLearnerAssignment.findUnique({
            where: {
                staff_id_learner_id: {
                    staff_id: staffId,
                    learner_id: learnerId
                }
            }
        });

        if (existing) throw new Error('Learner is already assigned to this staff member');

        return prisma.staffLearnerAssignment.create({
            data: {
                staff_id: staffId,
                learner_id: learnerId,
                assigned_by_id: assignedById,
                organization_id: organizationId
            }
        });
    }

    /**
     * Unassign learner from staff
     */
    static async unassignLearner(staffId: string, learnerId: string, organizationId: string) {
        return prisma.staffLearnerAssignment.deleteMany({
            where: {
                staff_id: staffId,
                learner_id: learnerId,
                organization_id: organizationId
            }
        });
    }

    /**
     * Get user activity logs
     */
    static async getUserActivityLogs(userId: string, organizationId: string) {
        return prisma.auditLog.findMany({
            where: {
                user_id: userId,
                organization_id: organizationId
            },
            orderBy: {
                created_at: 'desc'
            },
            take: 50
        });
    }

    /**
     * Update custom user permissions
     */
    static async updateUserPermissions(userId: string, permissionIds: string[]) {
        // Replace them together, so a bad id cannot leave the user with none
        await prisma.$transaction([
            prisma.userPermission.deleteMany({ where: { user_id: userId } }),
            prisma.userPermission.createMany({
                data: permissionIds.map(id => ({ user_id: userId, permission_id: id }))
            })
        ]);

        // Invalidate the cache so new permissions take effect immediately
        await permissionService.invalidatePermissions(userId);

        return true;
    }
}
