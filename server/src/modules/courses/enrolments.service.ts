import { enrolmentsRepository } from './enrolments.repository';
import { coursesRepository } from './courses.repository';
import { courseAccessService } from './course-access.service';
import { AppError } from '../../shared/errors/AppError';
import { prisma } from '../../config/database';
import { LessonStatus } from '@prisma/client';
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
        const validCourseWhere = await coursesRepository.getValidOrgCourseWhere(organizationId, { publishedOnly: true });
        // Ensure both user and course exist and course is an active assigned course in the target organization
        const [targetUser, targetCourse] = await Promise.all([
            prisma.user.findFirst({ where: { id: data.user_id, organization_id: organizationId, deleted_at: null } }),
            prisma.course.findFirst({
                where: {
                    ...validCourseWhere,
                    id: data.course_id,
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

    /** Assigns one course to many people at once. People who already have it are left as they are. */
    async createEnrolments(organizationId: string, courseId: string, userIds: string[]) {
        await courseAccessService.requireAccess(organizationId, courseId);
        const ids = [...new Set(userIds)];
        const people = await prisma.user.findMany({
            where: { id: { in: ids }, organization_id: organizationId, deleted_at: null },
            select: { id: true },
        });
        if (people.length !== ids.length) {
            throw new AppError('Some of these people are not in this organisation', 404, 'NOT_FOUND');
        }
        const { count } = await prisma.courseEnrolment.createMany({
            data: people.map((p) => ({ organization_id: organizationId, course_id: courseId, user_id: p.id })),
            skipDuplicates: true,
        });
        return { assigned: count, already_assigned: ids.length - count };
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

    /** Training can only be recorded by the person taking it. */
    private async getOwnEnrolment(organizationId: string, id: string, userId: string) {
        const enrolment = await this.getEnrolmentById(organizationId, id);
        if (enrolment.user_id !== userId) {
            throw new AppError('Forbidden: This enrolment belongs to someone else', 403, 'AUTH_FORBIDDEN');
        }
        return enrolment;
    }

    async updateProgress(organizationId: string, id: string, userId: string, progressPercent: number) {
        await this.getOwnEnrolment(organizationId, id, userId);

        // Conditional writes, because the player can send progress and completion at the same moment
        await prisma.courseEnrolment.updateMany({
            where: { id, organization_id: organizationId, status: { not: 'COMPLETED' } },
            data: { progress_percent: progressPercent },
        });
        if (progressPercent > 0) {
            await prisma.courseEnrolment.updateMany({
                where: { id, organization_id: organizationId, status: 'ENROLLED' },
                data: { status: 'IN_PROGRESS' },
            });
        }

        return this.getEnrolmentById(organizationId, id);
    }

    /**
     * Checks that every lesson is done and every quiz reached its own pass mark.
     * Returns the average quiz score, or null when the course has no scored quiz.
     */
    private async checkCourseWork(organizationId: string, enrolmentId: string, courseId: string, repeatIds: string[] = []) {
        const course: any = await coursesRepository.findById(organizationId, courseId);
        const progress = await prisma.lessonProgress.findMany({ where: { enrolment_id: enrolmentId } });
        const completed = new Map(
            progress.filter((p) => p.status === 'COMPLETED' && !repeatIds.includes(p.lesson_id)).map((p) => [p.lesson_id, p.quiz_score])
        );

        const sections: any[] = course?.sections || [];
        const lessons = sections.flatMap((s) => [
            ...(s.videos || []),
            ...(s.documents || []),
            ...(s.rich_text_lessons || []),
            ...(s.quizzes || []),
        ]);
        if (lessons.some((l) => !completed.has(l.id))) {
            throw new AppError('Please finish every lesson and quiz before completing the course', 409, 'COURSE_INCOMPLETE');
        }

        const scores: number[] = [];
        for (const quiz of sections.flatMap((s) => s.quizzes || [])) {
            const score = completed.get(quiz.id);
            // Quizzes passed before scores were saved have none
            if (score === null || score === undefined) continue;
            if (score < (quiz.pass_mark || course.pass_mark || 80)) {
                throw new AppError(`You need to pass "${quiz.title}" to complete the course`, 409, 'QUIZ_NOT_PASSED');
            }
            scores.push(score);
        }
        return scores.length ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length) : null;
    }

    /** The certificate of a completed course and the day it runs out. */
    private async findCertificate(organizationId: string, enrolment: any) {
        const course = enrolment.course;
        const titles = [course?.certificate_title, course?.title].filter(Boolean).map((t: string) => t.trim());
        const certificate = await prisma.cPDCertificate.findFirst({
            where: {
                organization_id: organizationId,
                user_id: enrolment.user_id,
                OR: titles.map((title) => ({ title: { equals: title, mode: 'insensitive' as const } })),
            },
        });
        const expiry =
            certificate?.expiry_date ||
            (enrolment.completed_date
                ? computeCertificateExpiry(new Date(enrolment.completed_date), course?.expiry_months)
                : null);
        return { certificate, expiry };
    }

    /** Finishing a course again must not renew its certificate, unless that has expired. */
    private async findCurrentCompletion(organizationId: string, enrolment: any) {
        if (enrolment.status !== 'COMPLETED') return null;
        const { certificate, expiry } = await this.findCertificate(organizationId, enrolment);
        if (expiry && expiry < new Date()) return null;
        const course = enrolment.course;
        return {
            ...enrolment,
            validity_months: course ? resolveValidityMonths(course.expiry_months) : 12,
            issued_certificate: certificate,
        };
    }

    /**
     * The work a learner has to repeat because the certificate has expired: the quizzes,
     * or every lesson when the course has none. Null while there is nothing to renew.
     */
    private async findRenewal(organizationId: string, enrolment: any) {
        if (enrolment.status !== 'COMPLETED' || enrolment.course?.certificate_enabled === false) return null;
        const { expiry } = await this.findCertificate(organizationId, enrolment);
        if (!expiry || expiry >= new Date()) return null;

        const course: any = await coursesRepository.findById(organizationId, enrolment.course_id);
        const sections: any[] = course?.sections || [];
        const quizzes = sections.flatMap((s) => s.quizzes || []);
        const lessons = quizzes.length
            ? quizzes
            : sections.flatMap((s) => [...(s.videos || []), ...(s.documents || []), ...(s.rich_text_lessons || [])]);

        // Anything finished after the expiry date already counts towards the renewal
        const redone = await prisma.lessonProgress.findMany({
            where: { enrolment_id: enrolment.id, status: 'COMPLETED', completed_at: { gt: expiry } },
            select: { lesson_id: true },
        });
        const redoneIds = new Set(redone.map((p) => p.lesson_id));
        return {
            expired_on: expiry.toISOString(),
            lesson_ids: lessons.map((l) => l.id as string).filter((id) => !redoneIds.has(id)),
        };
    }

    async completeEnrolment(organizationId: string, id: string, userId: string, reportedScore: number) {
        let enrolment = await this.getOwnEnrolment(organizationId, id, userId);
        await courseAccessService.requireAccess(organizationId, enrolment.course_id);
        const current = await this.findCurrentCompletion(organizationId, enrolment);
        if (current) return current;

        let course = enrolment.course as any;

        // Ensure org child course has the latest expiry_months & certificate config from its template
        if (course?.parent_template_id) {
            const didSync = await coursesRepository.syncCourseFromParentTemplateIfStale(course);
            if (didSync) {
                enrolment = await this.getEnrolmentById(organizationId, id);
                course = enrolment.course as any;
            }
        }

        const renewal = await this.findRenewal(organizationId, enrolment);
        const score =
            (await this.checkCourseWork(organizationId, id, enrolment.course_id, renewal?.lesson_ids)) ?? reportedScore;
        const completedAt = new Date();

        const updateData: any = {
            progress_percent: 100,
            score,
            completed_date: completedAt,
            status: 'COMPLETED',
        };

        const updated = await enrolmentsRepository.update(organizationId, id, updateData);
        let issuedCertificate: any = null;

        if (course && course.certificate_enabled !== false && course.auto_issue !== false) {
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
        
        if (enrolment.course?.parent_template_id) {
            const didSync = await coursesRepository.syncCourseFromParentTemplateIfStale(enrolment.course);
            if (didSync) {
                const refreshed = await enrolmentsRepository.getLearnerCourse(organizationId, userId, courseId);
                if (refreshed) enrolment = refreshed;
            }
        }

        return { ...enrolment, renewal: await this.findRenewal(organizationId, enrolment) };
    }

    async updateLessonProgress(organizationId: string, userId: string, courseId: string, data: { lesson_id: string, lesson_type: string, status: LessonStatus, time_spent?: number, quiz_score?: number }) {
        // First get the enrolment
        const enrolment = await enrolmentsRepository.findByUserAndCourse(organizationId, userId, courseId);
        if (!enrolment) {
            throw new AppError('Forbidden: Enrolment not found', 403, 'AUTH_FORBIDDEN');
        }
        await courseAccessService.requireAccess(organizationId, courseId);

        // A passed quiz cannot be taken again, unless the certificate has expired
        if (data.lesson_type === 'QUIZ') {
            const existing = await prisma.lessonProgress.findUnique({
                where: {
                    enrolment_id_lesson_id_lesson_type: {
                        enrolment_id: enrolment.id,
                        lesson_id: data.lesson_id,
                        lesson_type: data.lesson_type,
                    },
                },
            });
            if (existing?.status === 'COMPLETED') {
                const renewal = await this.findRenewal(organizationId, enrolment);
                if (!renewal?.lesson_ids.includes(data.lesson_id)) return existing;
            }
        }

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
                quiz_score: data.quiz_score ?? undefined,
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

        await prisma.courseEnrolment.updateMany({
            where: { id: enrolment.id, status: 'ENROLLED' },
            data: { status: 'IN_PROGRESS' },
        });

        return lessonProgress;
    }
}

export const enrolmentsService = new EnrolmentsService();
