import { prisma } from '../../config/database';
import { Prisma } from '@prisma/client';

export class EnrolmentsRepository {
    private buildValidCourseFilter(organizationId: string): Prisma.CourseWhereInput {
        return {
            organization_id: organizationId,
            deleted_at: null,
            status: 'PUBLISHED',
            is_template: false,
            NOT: {
                AND: [
                    { description: 'Statutory training module assigned via Compliance Hub.' },
                    { sections: { none: {} } },
                ],
            },
        };
    }

    async findAll(organizationId: string, filter?: { userId?: string; user_id?: string; courseId?: string; course_id?: string; status?: string }) {
        const where: Prisma.CourseEnrolmentWhereInput = {
            organization_id: organizationId,
            course: this.buildValidCourseFilter(organizationId),
        };

        if (filter?.userId || filter?.user_id) where.user_id = filter.userId || filter.user_id;
        if (filter?.courseId || filter?.course_id) where.course_id = filter.courseId || filter.course_id;
        if (filter?.status) where.status = filter.status as any;

        return prisma.courseEnrolment.findMany({
            where,
            include: {
                course: {
                    select: {
                        id: true,
                        title: true,
                        category: true,
                        level: true,
                        status: true,
                        duration_minutes: true,
                        thumbnail_url: true,
                        cpd_hours: true,
                        certificate_enabled: true,
                        certificate_title: true,
                        expiry_months: true,
                        parent_template_id: true,
                        updated_at: true,
                    },
                },
                user: {
                    select: {
                        id: true,
                        full_name: true,
                        email: true,
                        avatar_url: true,
                    },
                },
            },
            orderBy: { created_at: 'desc' },
        });
    }

    async findById(organizationId: string, id: string) {
        return prisma.courseEnrolment.findFirst({
            where: { id, organization_id: organizationId },
            include: {
                course: true,
                user: {
                    select: {
                        id: true,
                        full_name: true,
                        email: true,
                        avatar_url: true,
                    },
                },
            },
        });
    }

    async findByUserAndCourse(organizationId: string, userId: string, courseId: string) {
        return prisma.courseEnrolment.findFirst({
            where: {
                organization_id: organizationId,
                user_id: userId,
                course_id: courseId,
            },
        });
    }

    async create(organizationId: string, data: any) {
        return prisma.courseEnrolment.create({
            data: {
                ...data,
                organization_id: organizationId,
            },
            include: {
                course: true,
                user: {
                    select: {
                        id: true,
                        full_name: true,
                        email: true,
                    },
                },
            },
        });
    }

    async update(organizationId: string, id: string, data: any) {
        return prisma.courseEnrolment.update({
            where: { id, organization_id: organizationId },
            data,
            include: {
                course: true,
                user: {
                    select: {
                        id: true,
                        full_name: true,
                        email: true,
                    },
                },
            },
        });
    }

    async delete(organizationId: string, id: string) {
        return prisma.courseEnrolment.delete({
            where: { id, organization_id: organizationId },
        });
    }

    async getEnrolmentStats(organizationId: string, userId?: string) {
        const where: Prisma.CourseEnrolmentWhereInput = {
            organization_id: organizationId,
            course: this.buildValidCourseFilter(organizationId),
        };
        if (userId) where.user_id = userId;

        const [total, enrolled, inProgress, completed, failed] = await Promise.all([
            prisma.courseEnrolment.count({ where }),
            prisma.courseEnrolment.count({ where: { ...where, status: 'ENROLLED' } }),
            prisma.courseEnrolment.count({ where: { ...where, status: 'IN_PROGRESS' } }),
            prisma.courseEnrolment.count({ where: { ...where, status: 'COMPLETED' } }),
            prisma.courseEnrolment.count({ where: { ...where, status: 'FAILED' } }),
        ]);

        return { total, enrolled, in_progress: inProgress, completed, failed };
    }

    async getLearnerCourse(organizationId: string, userId: string, courseId: string) {
        return prisma.courseEnrolment.findFirst({
            where: {
                organization_id: organizationId,
                user_id: userId,
                course_id: courseId,
                course: this.buildValidCourseFilter(organizationId),
            },
            include: {
                lesson_progress: true,
                module_progress: true,
                course: {
                    include: {
                        organization: {
                            select: {
                                id: true,
                                name: true,
                                logo_url: true,
                                certificate_logo_url: true,
                            },
                        },
                        sections: {
                            orderBy: { sort_order: 'asc' },
                            include: {
                                videos: { orderBy: { sort_order: 'asc' } },
                                documents: { orderBy: { sort_order: 'asc' } },
                                rich_text_lessons: { orderBy: { sort_order: 'asc' } },
                                quizzes: {
                                    orderBy: { sort_order: 'asc' },
                                    include: {
                                        questions: {
                                            orderBy: { sort_order: 'asc' },
                                            include: {
                                                answers: { orderBy: { sort_order: 'asc' } }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        });
    }
}

export const enrolmentsRepository = new EnrolmentsRepository();
