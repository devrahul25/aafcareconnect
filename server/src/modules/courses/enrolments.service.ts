import { enrolmentsRepository } from './enrolments.repository';
import { coursesRepository } from './courses.repository';
import { AppError } from '../../shared/errors/AppError';
import { prisma } from '../../config/database';
import { computeCertificateExpiry, resolveValidityMonths } from '../../shared/utils/date';

export class EnrolmentsService {
    async getEnrolments(organizationId: string, query?: any) {
        await coursesRepository.syncStaleOrgCourses(organizationId);
        return enrolmentsRepository.findAll(organizationId, query);
    }

    async getEnrolmentById(organizationId: string, id: string) {
        const enrolment = await enrolmentsRepository.findById(organizationId, id);
        if (!enrolment) {
            throw new AppError('Enrolment not found', 404, 'NOT_FOUND');
        }
        return enrolment;
    }

    async createEnrolment(organizationId: string, data: any) {
        // Ensure both user and course exist and belong to the target organization (published & non-template)
        const [targetUser, targetCourse] = await Promise.all([
            prisma.user.findFirst({ where: { id: data.user_id, organization_id: organizationId, deleted_at: null } }),
            prisma.course.findFirst({
                where: {
                    id: data.course_id,
                    organization_id: organizationId,
                    deleted_at: null,
                    status: 'PUBLISHED',
                    is_template: false,
                },
            }),
        ]);

        if (!targetUser) {
            throw new AppError('Learner not found in this organization', 404, 'NOT_FOUND');
        }
        if (!targetCourse) {
            throw new AppError('Published course not found in this organization', 404, 'NOT_FOUND');
        }

        // Check if already enrolled
        const existing = await enrolmentsRepository.findByUserAndCourse(
            organizationId,
            data.user_id,
            data.course_id
        );

        if (existing) {
            throw new AppError('User is already enrolled in this course', 409, 'ALREADY_ENROLLED');
        }

        return enrolmentsRepository.create(organizationId, data);
    }

    async updateEnrolment(organizationId: string, id: string, data: any) {
        await this.getEnrolmentById(organizationId, id);
        return enrolmentsRepository.update(organizationId, id, data);
    }

    async deleteEnrolment(organizationId: string, id: string) {
        await this.getEnrolmentById(organizationId, id);
        return enrolmentsRepository.delete(organizationId, id);
    }

    async getEnrolmentStats(organizationId: string, userId?: string) {
        return enrolmentsRepository.getEnrolmentStats(organizationId, userId);
    }

    async updateProgress(organizationId: string, id: string, progressPercent: number) {
        const enrolment = await this.getEnrolmentById(organizationId, id);

        const updateData: any = { progress_percent: progressPercent };

        // Auto-update status based on progress
        if (progressPercent > 0 && enrolment.status === 'ENROLLED') {
            updateData.status = 'IN_PROGRESS';
        }

        return enrolmentsRepository.update(organizationId, id, updateData);
    }

    async completeEnrolment(organizationId: string, id: string, score: number) {
        let enrolment = await this.getEnrolmentById(organizationId, id);
        let course = enrolment.course as any;

        // Ensure org child course has the latest expiry_months & certificate config from its template
        if (course?.parent_template_id) {
            const didSync = await coursesRepository.syncCourseFromParentTemplateIfStale(course);
            if (didSync) {
                enrolment = await this.getEnrolmentById(organizationId, id);
                course = enrolment.course as any;
            }
        }

        const passed = score >= (course?.pass_mark || 80);
        const completedAt = new Date();

        const updateData: any = {
            progress_percent: 100,
            score,
            completed_date: completedAt,
            status: passed ? 'COMPLETED' : 'FAILED',
        };

        const updated = await enrolmentsRepository.update(organizationId, id, updateData);
        let issuedCertificate: any = null;

        if (passed && course && course.certificate_enabled !== false && course.auto_issue !== false) {
            const certTitle = (course.certificate_title || course.title || 'Course Certificate').trim();
            const org = await prisma.organization.findUnique({
                where: { id: organizationId },
                select: { name: true },
            });

            const issueDate = completedAt;
            const expiryDate = computeCertificateExpiry(issueDate, course.expiry_months);

            const cpdHours =
                Number(course.cpd_hours) > 0
                    ? Number(course.cpd_hours)
                    : course.duration_minutes && Number(course.duration_minutes) > 0
                    ? Number((Number(course.duration_minutes) / 60).toFixed(1))
                    : null;

            const existingCert = await prisma.cPDCertificate.findFirst({
                where: {
                    organization_id: organizationId,
                    user_id: enrolment.user_id,
                    OR: [
                        { title: { equals: certTitle, mode: 'insensitive' } },
                        { title: { equals: course.title, mode: 'insensitive' } },
                    ],
                },
            });

            const certData = {
                title: certTitle,
                provider: org?.name || 'AAF CareConnect',
                category: course.category || 'General',
                issue_date: issueDate,
                expiry_date: expiryDate,
                cpd_hours: cpdHours,
                status: 'VALID' as const,
                verified: true,
            };

            if (existingCert) {
                issuedCertificate = await prisma.cPDCertificate.update({
                    where: { id: existingCert.id },
                    data: certData,
                });
            } else {
                issuedCertificate = await prisma.cPDCertificate.create({
                    data: {
                        organization_id: organizationId,
                        user_id: enrolment.user_id,
                        ...certData,
                    },
                });
            }
        }

        return {
            ...updated,
            validity_months: course ? resolveValidityMonths(course.expiry_months) : 12,
            issued_certificate: issuedCertificate,
        };
    }

    async getLearnerCourse(organizationId: string, userId: string, courseId: string) {
        let enrolment = await enrolmentsRepository.getLearnerCourse(organizationId, userId, courseId);
        if (!enrolment) {
            throw new AppError('Forbidden: You do not have an active enrolment for this course', 403, 'AUTH_FORBIDDEN');
        }
        
        // Ensure status is active/enrolled, not revoked
        if (enrolment.status === 'FAILED') {
             throw new AppError('Forbidden: Your enrolment for this course is inactive or failed', 403, 'AUTH_FORBIDDEN');
        }

        if (enrolment.course?.parent_template_id) {
            const didSync = await coursesRepository.syncCourseFromParentTemplateIfStale(enrolment.course);
            if (didSync) {
                const refreshed = await enrolmentsRepository.getLearnerCourse(organizationId, userId, courseId);
                if (refreshed) enrolment = refreshed;
            }
        }

        return enrolment;
    }

    async updateLessonProgress(organizationId: string, userId: string, courseId: string, data: { lesson_id: string, lesson_type: string, status: string, time_spent?: number, quiz_score?: number }) {
        // First get the enrolment
        const enrolment = await enrolmentsRepository.findByUserAndCourse(organizationId, userId, courseId);
        if (!enrolment) {
            throw new AppError('Forbidden: Enrolment not found', 403, 'AUTH_FORBIDDEN');
        }

        // We use Prisma directly here because it's a specific sub-model update
        const { prisma } = require('../../config/database');
        
        // Upsert the lesson progress
        const lessonProgress = await prisma.lessonProgress.upsert({
            where: {
                enrolment_id_lesson_id_lesson_type: {
                    enrolment_id: enrolment.id,
                    lesson_id: data.lesson_id,
                    lesson_type: data.lesson_type
                }
            },
            update: {
                status: data.status,
                time_spent: data.time_spent ? { increment: data.time_spent } : undefined,
                quiz_score: data.quiz_score ?? null,
                last_viewed_at: new Date(),
                completed_at: data.status === 'COMPLETED' ? new Date() : undefined,
            },
            create: {
                enrolment_id: enrolment.id,
                lesson_id: data.lesson_id,
                lesson_type: data.lesson_type,
                status: data.status,
                time_spent: data.time_spent || 0,
                quiz_score: data.quiz_score ?? null,
                last_viewed_at: new Date(),
                completed_at: data.status === 'COMPLETED' ? new Date() : undefined,
            }
        });

        if (enrolment.status === 'ENROLLED') {
            await enrolmentsRepository.update(organizationId, enrolment.id, { status: 'IN_PROGRESS' });
        }

        return lessonProgress;
    }
}

export const enrolmentsService = new EnrolmentsService();
