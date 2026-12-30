import { prisma } from '../../config/database';
import { AppError } from '../../shared/errors/AppError';
import { EmailService } from '../../shared/providers/email/email.service';
import { Prisma, CertificateStatus } from '@prisma/client';
import { coursesRepository } from '../courses/courses.repository';
import { loadTraining, summariseTraining } from '../dashboard/training-metrics';

const LEARNER_ROLES = ['learner', 'foster_carer', 'carer', 'user'];

export class ComplianceRepository {
    /**
     * Compute comprehensive real-time compliance summary and metrics
     */
    async getSummary(organizationId: string) {
        const [training, complianceRecords] = await Promise.all([
            loadTraining({ organizationId }),
            prisma.complianceRecord.findMany({
                where: { organization_id: organizationId },
                orderBy: { created_at: 'desc' }
            })
        ]);
        const { now, people } = training;
        const summary = summariseTraining(training);
        const names = new Map(people.map((p) => [p.id, p.name]));

        const overdueCount = summary.certificates.expired;
        const renewalsDueCount =
            overdueCount +
            summary.certificate_list.filter((c) => c.status === 'expiring' && (c.days_left ?? 0) <= 60).length;

        // Department breakdown
        const depts: Record<string, { name: string; staff: number; assigned: number; current: number; color: string }> = {
            managers: { name: 'Managers & Supervisors', staff: 0, assigned: 0, current: 0, color: 'bg-emerald-500' },
            trainers: { name: 'Trainers & Assessors', staff: 0, assigned: 0, current: 0, color: 'bg-blue-500' },
            learners: { name: 'Foster Carers & Learners', staff: 0, assigned: 0, current: 0, color: 'bg-indigo-500' },
            general:  { name: 'Core Agency Staff', staff: 0, assigned: 0, current: 0, color: 'bg-amber-500' }
        };

        people.forEach((p) => {
            const roleName = p.role.toLowerCase().replace(/ /g, '_');
            let deptKey = 'general';
            if (['org_admin', 'manager', 'super_admin'].includes(roleName)) deptKey = 'managers';
            else if (['trainer', 'assessor'].includes(roleName)) deptKey = 'trainers';
            else if (LEARNER_ROLES.includes(roleName)) deptKey = 'learners';

            depts[deptKey].staff++;
            depts[deptKey].assigned += p.assigned;
            depts[deptKey].current += p.current;
        });

        const deptCompliance = Object.values(depts)
            .filter(d => d.assigned > 0)
            .map(d => ({
                name: d.name,
                staff: d.staff,
                score: Math.round((d.current / d.assigned) * 100),
                color: d.color
            }));

        // Live Risk Summary items generated from real expired / expiring certs
        const liveRisks = training.certificates.flatMap(c => {
            if (!c.expiry_date) return [];
            const days = Math.ceil((c.expiry_date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            if (days > 90) return [];
            const person = names.get(c.user_id) || 'Unknown';
            const issue =
                days < 0 ? `expired ${-days} day${days === -1 ? '' : 's'} ago`
                : days === 0 ? 'expires today'
                : `expires in ${days} day${days === 1 ? '' : 's'}`;
            const level = days <= 0 ? 'critical' : days <= 14 ? 'high' : days <= 45 ? 'medium' : 'low';
            return [{
                level,
                person,
                userId: c.user_id,
                certificateId: c.recorded ? c.id : null,
                area: c.category,
                title: c.title,
                issue: `${c.title} ${issue}`,
                label: `${person}: ${c.title} ${issue}`,
                days
            }];
        }).sort((a, b) => a.days - b.days);

        const unreadAlerts = overdueCount + complianceRecords.filter(r => r.status === 'OPEN').length;

        return {
            agencyScore: summary.compliance.percent,
            fullyCompliant: summary.people.compliant,
            totalStaff: people.length,
            expiring: summary.certificates.expiring,
            overdueCerts: overdueCount,
            renewalsDue: renewalsDueCount,
            highRisk: summary.people.high_risk,
            unreadAlerts,
            deptCompliance,
            liveRisks,
            states: summary.states,
            areas: summary.categories
        };
    }

    /**
     * Get real staff matrix with computed live compliance attributes
     */
    async getStaffMatrix(organizationId: string) {
        const colors = ['bg-blue-600', 'bg-indigo-600', 'bg-violet-600', 'bg-emerald-600', 'bg-rose-600', 'bg-amber-600', 'bg-cyan-600'];
        const { now, people, certificates } = await loadTraining({ organizationId });

        return people.map((p, idx) => {
            const userCerts = certificates.filter(c => c.user_id === p.id);
            const riskLevel =
                p.status === 'high_risk' ? 'high' : p.status === 'attention' || p.expiring_certificates > 0 ? 'medium' : 'low';

            return {
                id: p.id,
                name: p.name,
                email: p.email,
                role: p.role,
                avatar: p.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase(),
                avatarColor: colors[idx % colors.length],
                score: p.compliance,
                riskLevel,
                validCerts: p.certificates - p.expired_certificates,
                expiring: p.expiring_certificates,
                expired: p.expired_certificates,
                renewalsDue: p.expiring_certificates + p.expired_certificates,
                mandatoryPct: p.mandatory_percent,
                certs: p.certificates,
                cpdHours: p.cpd_hours,
                certificates: userCerts.map(c => {
                    const daysRemaining = c.expiry_date 
                        ? Math.ceil((new Date(c.expiry_date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
                        : 365;
                    const status = daysRemaining <= 0 ? 'expired' : (daysRemaining <= 90 ? 'expiring_soon' : 'valid');
                    return {
                        id: c.id,
                        recorded: c.recorded,
                        title: c.title,
                        provider: c.provider,
                        category: c.category,
                        status,
                        days: daysRemaining,
                        expiry: c.expiry_date,
                        issueDate: c.issue_date
                    };
                })
            };
        });
    }

    /**
     * Get expiring and expired certificates
     */
    async getExpiringCerts(organizationId: string) {
        const colors = ['bg-blue-600', 'bg-indigo-600', 'bg-violet-600', 'bg-emerald-600', 'bg-rose-600', 'bg-amber-600'];
        const { certificate_list } = summariseTraining(await loadTraining({ organizationId }));

        const mapped = certificate_list.map((c, i) => ({
            id: c.id,
            // Null for a completed course that has no certificate record to renew by hand
            certificateId: c.recorded ? c.id : null,
            title: c.title,
            person: c.name,
            userId: c.user_id,
            avatar: c.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase(),
            avatarColor: colors[i % colors.length],
            provider: c.provider || 'Provider not recorded',
            category: c.category,
            expiry: c.expiry ? c.expiry.toISOString().split('T')[0] : null,
            daysRemaining: c.days_left,
            status: c.status
        }));

        return {
            expiring: mapped.filter(c => c.status === 'expiring'),
            expired: mapped.filter(c => c.status === 'expired')
        };
    }

    /**
     * Mandatory training completion tracker
     */
    async getMandatoryTraining(organizationId: string) {
        const validCourseWhere = await coursesRepository.getValidOrgCourseWhere(organizationId, { publishedOnly: true });

        const [training, courses] = await Promise.all([
            loadTraining({ organizationId }),
            prisma.course.findMany({
                where: {
                    ...validCourseWhere,
                    mandatory: true
                },
                select: { id: true, title: true, category: true }
            })
        ]);

        const totalStaff = training.people.length;
        if (totalStaff === 0 || courses.length === 0) {
            return [];
        }

        return courses.map(course => {
            // An expired certificate means the training has to be done again
            const completedCount = training.courses.filter(c => c.course.id === course.id && c.state === 'current').length;
            const overdueCount = Math.max(0, totalStaff - completedCount);

            const cat = (course.category || '').toLowerCase();
            const icon = cat.includes('safeguard') ? '🛡️' : cat.includes('health') || cat.includes('first') ? '🩹' : cat.includes('fire') ? '🔥' : '📚';

            return {
                id: course.id,
                area: course.title,
                icon,
                required: totalStaff,
                completed: completedCount,
                overdue: overdueCount
            };
        });
    }

    /**
     * Real-time compliance alerts
     */
    async getAlerts(organizationId: string) {
        const now = new Date();
        const [certificates, records] = await Promise.all([
            prisma.cPDCertificate.findMany({
                where: { organization_id: organizationId, user: { status: 'ACTIVE', deleted_at: null } },
                include: { user: { select: { id: true, full_name: true, email: true } } },
                orderBy: { expiry_date: 'asc' }
            }),
            prisma.complianceRecord.findMany({
                where: { organization_id: organizationId, status: { in: ['OPEN', 'UNDER_REVIEW'] } },
                orderBy: { created_at: 'desc' }
            })
        ]);

        const alerts: any[] = [];

        certificates.forEach(c => {
            if (!c.expiry_date) return;
            const days = Math.ceil((new Date(c.expiry_date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            if (days <= 0) {
                alerts.push({
                    id: `cert-exp-${c.id}`,
                    type: 'critical',
                    title: `Expired Certificate: ${c.title}`,
                    body: `${c.user?.full_name || 'Staff'} has an expired ${c.title} certificate (${Math.abs(days)} days overdue). Ofsted compliance at immediate risk.`,
                    icon: '🚨',
                    time: 'Immediate Action Required',
                    read: false,
                    certificateId: c.id,
                    userId: c.user_id
                });
            } else if (days <= 30) {
                alerts.push({
                    id: `cert-soon-${c.id}`,
                    type: 'warning',
                    title: `Renewal Required: ${c.title}`,
                    body: `${c.user?.full_name || 'Staff'} certificate for ${c.title} expires in ${days} days. Renewal recommended.`,
                    icon: '⚠️',
                    time: `${days} days left`,
                    read: false,
                    certificateId: c.id,
                    userId: c.user_id
                });
            }
        });

        records.forEach(r => {
            alerts.push({
                id: `rec-${r.id}`,
                type: r.priority === 'CRITICAL' ? 'critical' : (r.priority === 'HIGH' ? 'warning' : 'info'),
                title: r.title,
                body: r.description || `Compliance record logged with ${r.priority} priority.`,
                icon: '📋',
                time: 'Open Item',
                read: false,
                recordId: r.id
            });
        });

        return alerts;
    }

    /**
     * Send reminder to staff for certificate renewal or training
     */
    async sendReminder(organizationId: string, data: { certificateId?: string; userId?: string; courseId?: string; message?: string }) {
        const org = await prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } });
        let text = data.message || 'You have training that needs your attention.';
        const where: Prisma.UserWhereInput = { organization_id: organizationId, status: 'ACTIVE', deleted_at: null };

        if (data.certificateId) {
            const cert = await prisma.cPDCertificate.findFirst({
                where: { id: data.certificateId, organization_id: organizationId }
            });
            if (!cert) throw new AppError('Certificate not found in this organization', 404, 'NOT_FOUND');
            where.id = cert.user_id;
            const expiry = cert.expiry_date
                ? new Date(cert.expiry_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
                : null;
            const expired = cert.expiry_date && cert.expiry_date < new Date();
            text = `Your certificate "${cert.title}" ${expiry ? `${expired ? 'expired' : 'expires'} on ${expiry}` : 'needs renewing'}. Please sign in to renew your training.`;
        } else if (data.userId) {
            where.id = data.userId;
        } else if (data.courseId) {
            const course = await prisma.course.findFirst({ where: { id: data.courseId, organization_id: organizationId } });
            if (!course) throw new AppError('Course not found in this organisation', 404, 'NOT_FOUND');
            where.course_enrolments = { none: { course_id: course.id, status: 'COMPLETED' } };
            text = `You have not yet completed the mandatory course "${course.title}". Please sign in to complete it.`;
        } else {
            throw new AppError('Choose who to remind', 400, 'BAD_REQUEST');
        }

        const users = await prisma.user.findMany({ where, select: { email: true, full_name: true } });
        if (users.length === 0) throw new AppError('There is no active user to remind', 404, 'NOT_FOUND');

        const emailService = new EmailService();
        let sent = 0;
        for (const user of users) {
            try {
                await emailService.sendTrainingReminderEmail(user.email, user.full_name, org?.name, text);
                sent++;
            } catch {
                // Already logged by the email service; keep going with the others
            }
        }
        if (sent === 0) throw new AppError('The reminder email could not be sent', 502, 'EMAIL_FAILED');

        return { success: true, sent, failed: users.length - sent };
    }

    /**
     * Renew an existing certificate in real-time
     */
    async renewCertificate(organizationId: string, data: { certificateId: string; renewalDays?: number; provider?: string }) {
        const cert = await prisma.cPDCertificate.findFirst({
            where: { id: data.certificateId, organization_id: organizationId }
        });

        if (!cert) {
            throw new AppError('Certificate not found in this organization', 404, 'NOT_FOUND');
        }

        const now = new Date();
        const renewalDays = data.renewalDays || 365; // default 1-year renewal
        const newExpiry = new Date(now);
        newExpiry.setDate(newExpiry.getDate() + renewalDays);

        const updated = await prisma.cPDCertificate.update({
            where: { id: data.certificateId },
            data: {
                issue_date: now,
                expiry_date: newExpiry,
                status: CertificateStatus.VALID,
                verified: true,
                provider: data.provider || cert.provider
            },
            include: { user: { select: { id: true, full_name: true, email: true } } }
        });

        return updated;
    }

    /**
     * Assign a published course of this organisation to one user, or to everyone active who does not have it yet.
     * Existing enrolments are left as they are, so nobody loses progress.
     */
    async assignTraining(organizationId: string, data: { userId?: string; courseId?: string; title?: string; category?: string }) {
        const validCourseWhere = await coursesRepository.getValidOrgCourseWhere(organizationId, { publishedOnly: true });
        let courseId = data.courseId;

        if (courseId) {
            const validCourse = await prisma.course.findFirst({
                where: {
                    ...validCourseWhere,
                    id: courseId,
                },
            });
            if (!validCourse) {
                throw new AppError('Course not found or not published in this organisation', 404, 'NOT_FOUND');
            }
        } else {
            const existingCourse = await prisma.course.findFirst({
                where: {
                    ...validCourseWhere,
                    ...(data.title ? { title: { contains: data.title, mode: 'insensitive' } } : {}),
                },
                orderBy: { sort_order: 'asc' },
            });

            if (!existingCourse) {
                throw new AppError('No matching published course was found in this organisation', 404, 'NOT_FOUND');
            }
            courseId = existingCourse.id;
        }

        const users = await prisma.user.findMany({
            where: {
                organization_id: organizationId,
                status: 'ACTIVE',
                deleted_at: null,
                ...(data.userId ? { id: data.userId } : {}),
            },
            select: { id: true },
        });
        if (users.length === 0) {
            throw new AppError('User not found in this organisation', 404, 'NOT_FOUND');
        }

        const { count } = await prisma.courseEnrolment.createMany({
            data: users.map((user) => ({
                organization_id: organizationId,
                course_id: courseId as string,
                user_id: user.id,
                status: 'ENROLLED' as const,
                progress_percent: 0,
            })),
            skipDuplicates: true,
        });

        return { assigned: count, already_assigned: users.length - count };
    }

    /**
     * Standard Compliance Record methods
     */
    async findAll(organizationId: string, filter?: { type?: string; status?: string; priority?: string; carerId?: string; userId?: string }) {
        const where: Prisma.ComplianceRecordWhereInput = { organization_id: organizationId };

        if (filter?.type) where.type = filter.type as any;
        if (filter?.status) where.status = filter.status as any;
        if (filter?.priority) where.priority = filter.priority as any;
        if (filter?.carerId) where.carer_id = filter.carerId;
        if (filter?.userId) where.OR = [{ assigned_to_id: filter.userId }, { carer_id: filter.userId }];

        return prisma.complianceRecord.findMany({
            where,
            include: {
                assigned_to: { select: { id: true, full_name: true, email: true } },
                carer: { select: { id: true, full_name: true, email: true } },
            },
            orderBy: [{ priority: 'desc' }, { created_at: 'desc' }],
        });
    }

    async findById(organizationId: string, id: string) {
        return prisma.complianceRecord.findFirst({
            where: { id, organization_id: organizationId },
            include: {
                assigned_to: { select: { id: true, full_name: true, email: true, avatar_url: true } },
                carer: { select: { id: true, full_name: true, email: true, avatar_url: true } },
            },
        });
    }

    async create(organizationId: string, data: any) {
        return prisma.complianceRecord.create({
            data: { ...data, organization_id: organizationId },
            include: {
                assigned_to: { select: { id: true, full_name: true, email: true } },
                carer: { select: { id: true, full_name: true, email: true } },
            },
        });
    }

    async update(organizationId: string, id: string, data: any) {
        return prisma.complianceRecord.update({
            where: { id, organization_id: organizationId },
            data,
            include: {
                assigned_to: { select: { id: true, full_name: true, email: true } },
                carer: { select: { id: true, full_name: true, email: true } },
            },
        });
    }

    async delete(organizationId: string, id: string) {
        return prisma.complianceRecord.delete({
            where: { id, organization_id: organizationId },
        });
    }

    async getStats(organizationId: string) {
        const [total, open, underReview, resolved, closed, critical, high] = await Promise.all([
            prisma.complianceRecord.count({ where: { organization_id: organizationId } }),
            prisma.complianceRecord.count({ where: { organization_id: organizationId, status: 'OPEN' } }),
            prisma.complianceRecord.count({ where: { organization_id: organizationId, status: 'UNDER_REVIEW' } }),
            prisma.complianceRecord.count({ where: { organization_id: organizationId, status: 'RESOLVED' } }),
            prisma.complianceRecord.count({ where: { organization_id: organizationId, status: 'CLOSED' } }),
            prisma.complianceRecord.count({ where: { organization_id: organizationId, priority: 'CRITICAL' } }),
            prisma.complianceRecord.count({ where: { organization_id: organizationId, priority: 'HIGH' } }),
        ]);

        return { total, open, under_review: underReview, resolved, closed, critical, high };
    }
}

export const complianceRepository = new ComplianceRepository();
