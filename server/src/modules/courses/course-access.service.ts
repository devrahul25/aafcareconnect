import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../shared/errors/AppError';
import { coursesRepository } from './courses.repository';

/**
 * The one place that decides which courses an organisation may use.
 *
 * The super admin gives a course by copying its template into the organisation; the organisation
 * then assigns that copy to its own people. Taking a course away archives the copy, so nobody can
 * open it, but progress and results are kept and come back if the course is given again.
 *
 * Giving a course twice changes nothing, so other parts of the system (a paid order, for example)
 * can call `give` without checking first.
 */
export class CourseAccessService {
  /** Every published course, plus any the organisation has or had, with its people's progress. */
  async list(organizationId: string) {
    await this.requireOrganization(organizationId);

    const [templates, copies] = await Promise.all([
      prisma.course.findMany({
        where: { organization_id: null, is_template: true, deleted_at: null },
        select: {
          id: true, title: true, category: true, level: true, status: true,
          duration_minutes: true, mandatory: true, thumbnail_url: true,
        },
        orderBy: [{ sort_order: 'asc' }, { title: 'asc' }],
      }),
      prisma.course.findMany({
        where: { organization_id: organizationId, is_template: false, parent_template_id: { not: null } },
        select: {
          id: true, parent_template_id: true, status: true, deleted_at: true, created_at: true,
          enrolments: { where: { user: { deleted_at: null } }, select: { status: true } },
        },
        orderBy: { created_at: 'asc' },
      }),
    ]);

    return templates
      .map((template) => {
        const own = copies.filter((c) => c.parent_template_id === template.id);
        const active = own.find((c) => this.isActive(c));
        const enrolments = own.flatMap((c) => c.enrolments);
        return {
          ...template,
          assigned: Boolean(active) && template.status !== 'ARCHIVED',
          course_id: active?.id ?? null,
          assigned_at: active?.created_at ?? null,
          had_before: own.length > 0,
          people: enrolments.length,
          completed: enrolments.filter((e) => e.status === 'COMPLETED').length,
        };
      })
      .filter((t) => t.status === 'PUBLISHED' || (t.assigned && t.status !== 'ARCHIVED'));
  }

  /** Gives courses to an organisation. Ones it already has are left as they are. */
  async give(organizationId: string, templateIds: string[], actorId?: string) {
    await this.requireOrganization(organizationId);
    const ids = [...new Set(templateIds)];
    const templates = await prisma.course.findMany({
      where: { id: { in: ids }, organization_id: null, is_template: true, deleted_at: null },
      select: { id: true, title: true, status: true },
    });
    if (templates.length !== ids.length) throw new AppError('Course not found', 404, 'NOT_FOUND');

    const result = { added: 0, restored: 0, unchanged: 0 };
    for (const template of templates) {
      const outcome = await this.locked(organizationId, async (tx) => {
        const copies = await tx.course.findMany({
          where: { organization_id: organizationId, parent_template_id: template.id },
          select: { id: true, status: true, deleted_at: true, _count: { select: { enrolments: true } } },
        });
        if (copies.some((c) => this.isActive(c))) return 'unchanged';
        if (template.status !== 'PUBLISHED') {
          throw new AppError(`Publish "${template.title}" before assigning it`, 409, 'COURSE_NOT_PUBLISHED');
        }
        if (copies.length === 0) {
          await coursesRepository.assignTemplate(organizationId, template.id, actorId, tx);
          return 'added';
        }
        // Bring back the copy that holds people's progress
        const best = copies.reduce((a, b) => (b._count.enrolments > a._count.enrolments ? b : a));
        await tx.course.update({ where: { id: best.id }, data: { status: 'PUBLISHED', deleted_at: null } });
        return 'restored';
      });
      result[outcome as keyof typeof result]++;
    }
    return result;
  }

  /** Takes courses away. People lose access straight away; their records stay. */
  async take(organizationId: string, templateIds: string[]) {
    await this.requireOrganization(organizationId);
    const { count } = await prisma.course.updateMany({
      where: {
        organization_id: organizationId,
        is_template: false,
        parent_template_id: { in: templateIds },
        status: { not: 'ARCHIVED' },
      },
      data: { status: 'ARCHIVED' },
    });
    return { removed: count };
  }

  /** Makes an organisation's courses match a list exactly. */
  async set(organizationId: string, templateIds: string[], actorId?: string) {
    const current = await prisma.course.findMany({
      where: {
        organization_id: organizationId,
        is_template: false,
        parent_template_id: { not: null },
        deleted_at: null,
        status: { not: 'ARCHIVED' },
      },
      select: { parent_template_id: true },
    });
    const wanted = new Set(templateIds);
    const has = new Set(current.map((c) => c.parent_template_id as string));
    const given = await this.give(organizationId, [...wanted].filter((id) => !has.has(id)), actorId);
    const taken = await this.take(organizationId, [...has].filter((id) => !wanted.has(id)));
    return { ...given, ...taken };
  }

  /** Stops work being saved on a course the organisation no longer has. */
  async requireAccess(organizationId: string, courseId: string) {
    const where = await coursesRepository.getValidOrgCourseWhere(organizationId, { publishedOnly: true });
    const course = await prisma.course.findFirst({ where: { ...where, id: courseId }, select: { id: true } });
    if (!course) {
      throw new AppError('Your organisation no longer has this course', 403, 'COURSE_NOT_AVAILABLE');
    }
  }

  private isActive(copy: { status: string; deleted_at: Date | null }) {
    return copy.status !== 'ARCHIVED' && !copy.deleted_at;
  }

  private async requireOrganization(id: string) {
    const found = await prisma.organization.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new AppError('Organisation not found', 404, 'NOT_FOUND');
  }

  /** One change at a time for each organisation, so two clicks cannot create the same course twice. */
  private locked<T>(organizationId: string, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${organizationId}))`;
        return work(tx as unknown as Prisma.TransactionClient);
      },
      { timeout: 20000, maxWait: 10000 },
    );
  }
}

export const courseAccessService = new CourseAccessService();
