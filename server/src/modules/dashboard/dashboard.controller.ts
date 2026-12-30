import { Request, Response } from 'express';
import { AuditEventType, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { sendResponse } from '../../shared/utils/response';
import { AppError } from '../../shared/errors/AppError';
import { AuthenticatedRequest } from '../auth/auth.middleware';
import { authorizationService } from '../auth/authorization.service';
import { isSuperAdmin } from '../auth/super-admin.guard';
import { courseHours, loadTraining, monthlyGrowth, recentTraining, summariseTraining } from './training-metrics';

const DAY = 24 * 60 * 60 * 1000;
const RENEWAL_WINDOW_DAYS = 60;

const readMonths = (req: Request) => (Number(req.query.months) === 12 ? 12 : 6);

const can = (req: Request, resource: string, action: string) =>
  authorizationService.can(req as unknown as AuthenticatedRequest, resource, action);

/** Platform-wide figures for super admins. */
export const getSuperAdminDashboard = asyncHandler(async (req: Request, res: Response) => {
  const months = readMonths(req);
  const now = new Date();

  const [training, organizations, users, subscriptions] = await Promise.all([
    loadTraining({}),
    prisma.organization.findMany({
      where: { deleted_at: null },
      select: { id: true, name: true, status: true, created_at: true },
      orderBy: { name: 'asc' },
    }),
    prisma.user.findMany({
      where: { deleted_at: null, organization: { deleted_at: null } },
      select: { created_at: true, status: true },
    }),
    prisma.subscription.findMany({
      where: { organization: { deleted_at: null } },
      select: { status: true, renewal_date: true, organization: { select: { id: true, name: true } } },
    }),
  ]);
  const { certificate_list: _certificates, needs_help: _needsHelp, ...summary } = summariseTraining(training, months);

  const renewals = subscriptions
    .filter((s) => s.status === 'ACTIVE' && s.renewal_date)
    .map((s) => ({
      organization_id: s.organization.id,
      name: s.organization.name,
      date: s.renewal_date!,
      days_left: Math.ceil((s.renewal_date!.getTime() - now.getTime()) / DAY),
    }))
    .filter((r) => r.days_left <= RENEWAL_WINDOW_DAYS)
    .sort((a, b) => a.days_left - b.days_left);

  sendResponse(res, 200, {
    ...summary,
    organizations: {
      total: organizations.length,
      active: organizations.filter((o) => o.status !== 'SUSPENDED').length,
      list: organizations.map((o) => {
        const people = training.people.filter((p) => p.organization_id === o.id);
        const assigned = people.reduce((sum, p) => sum + p.assigned, 0);
        const current = people.reduce((sum, p) => sum + p.current, 0);
        return {
          id: o.id,
          name: o.name,
          status: o.status,
          people: people.length,
          assigned,
          current,
          percent: assigned ? Math.round((current / assigned) * 100) : null,
          high_risk: people.filter((p) => p.status === 'high_risk').length,
        };
      }),
    },
    accounts: {
      total: users.length,
      pending: users.filter((u) => u.status === 'PENDING_APPROVAL').length,
    },
    subscriptions: { active: subscriptions.filter((s) => s.status === 'ACTIVE').length, renewals },
    organization_growth: monthlyGrowth(organizations.map((o) => o.created_at), months, now),
    user_growth: monthlyGrowth(users.map((u) => u.created_at), months, now),
    recent_activity: recentTraining(training),
  });
});

/** One organisation's figures, for its own staff and for super admins. */
export const getOrganizationDashboard = asyncHandler(async (req: Request, res: Response) => {
  const requested = req.params.orgId as string;
  const own = ['current', 'null', 'undefined', 'default'].includes(requested);
  const orgId = own ? req.user!.organization_id : requested;

  const organization = orgId
    ? await prisma.organization.findUnique({
        where: { id: orgId },
        include: { subscriptions: { orderBy: { created_at: 'desc' }, take: 1 } },
      })
    : null;
  if (!organization) throw new AppError('Organisation not found', 404, 'NOT_FOUND');

  const training = await loadTraining({ organizationId: organization.id });
  const { certificate_list, needs_help, ...summary } = summariseTraining(training, readMonths(req));

  // Totals are for all staff; details about named people need permission
  const seesPeople =
    isSuperAdmin(req) ||
    (await can(req, 'reports', 'read')) ||
    (await can(req, 'learners', 'read')) ||
    (await can(req, 'certificates', 'read')) ||
    (await can(req, 'compliance', 'read'));

  sendResponse(res, 200, {
    ...summary,
    organization,
    sees_people: seesPeople,
    people_list: seesPeople ? training.people : [],
    certificate_list: seesPeople ? certificate_list : [],
    needs_help: seesPeople ? needs_help : [],
    recent_activity: seesPeople ? recentTraining(training) : [],
  });
});

/** Figures for the learners assigned to the signed-in manager or trainer. */
export const getTeamDashboard = asyncHandler(async (req: Request, res: Response) => {
  const assignments = await prisma.staffLearnerAssignment.findMany({
    where: { staff_id: req.user!.id, organization_id: req.user!.organization_id! },
    select: { learner_id: true },
  });
  const training = await loadTraining({
    organizationId: req.user!.organization_id!,
    userIds: assignments.map((a) => a.learner_id),
  });

  sendResponse(res, 200, {
    ...summariseTraining(training, readMonths(req)),
    sees_people: true,
    people_list: training.people,
    recent_activity: recentTraining(training),
  });
});

/** The signed-in person's own training. */
export const getMyDashboard = asyncHandler(async (req: Request, res: Response) => {
  const training = await loadTraining({ organizationId: req.user!.organization_id!, userIds: [req.user!.id] });
  const { compliance, states, cpd_hours, certificates, certificate_list, average_score } = summariseTraining(training);

  sendResponse(res, 200, {
    compliance,
    states,
    cpd_hours,
    average_score,
    certificates,
    certificate_list,
    courses: training.courses.map((c) => ({
      id: c.id,
      course_id: c.course.id,
      title: c.course.title,
      category: c.course.category,
      thumbnail_url: c.course.thumbnail_url,
      minutes: c.course.duration_minutes,
      hours: courseHours(c.course),
      state: c.state,
      progress: c.progress,
      score: c.score,
      failed_score: c.failed_score,
      assigned_at: c.assigned_at,
      completed_at: c.completed_at,
      expires_at: c.expires_at,
      updated_at: c.updated_at,
    })),
  });
});

/** Subscriptions with the number of places in use. */
export const listSubscriptions = asyncHandler(async (_req: Request, res: Response) => {
  const [subscriptions, training] = await Promise.all([
    prisma.subscription.findMany({
      where: { organization: { deleted_at: null } },
      include: { organization: { select: { id: true, name: true } } },
      orderBy: { organization: { name: 'asc' } },
    }),
    loadTraining({}),
  ]);

  sendResponse(
    res,
    200,
    subscriptions.map((s) => {
      const people = training.people.filter((p) => p.organization_id === s.organization_id);
      return {
        id: s.id,
        organization_id: s.organization_id,
        organization_name: s.organization.name,
        plan: s.plan,
        status: s.status,
        billing_cycle: s.billing_cycle,
        start_date: s.start_date,
        renewal_date: s.renewal_date,
        learners: people.filter((p) => !p.is_staff).length,
        max_learners: s.max_learners,
        staff: people.filter((p) => p.is_staff).length,
        max_staff: s.max_staff,
        storage_limit: s.storage_limit,
      };
    })
  );
});

/** Sign-in and account events. Organisations see their own; super admins see all of them. */
export const listAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Math.trunc(Number(req.query.page)) || 1);
  const limit = Math.min(1000, Math.max(1, Math.trunc(Number(req.query.limit)) || 25));
  const search = String(req.query.search || '').trim();
  const eventType = String(req.query.event_type || '');
  const userId = String(req.query.user_id || '');

  const where: Prisma.AuditLogWhereInput = {};
  if (!isSuperAdmin(req)) where.organization_id = req.user!.organization_id!;
  else if (req.query.organization_id) where.organization_id = String(req.query.organization_id);
  if (Object.keys(AuditEventType).includes(eventType)) where.event_type = eventType as AuditEventType;
  if (userId) where.user_id = userId;
  if (search) {
    where.OR = [
      { description: { contains: search, mode: 'insensitive' } },
      { user: { full_name: { contains: search, mode: 'insensitive' } } },
      { user: { email: { contains: search, mode: 'insensitive' } } },
    ];
  }

  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { created_at: 'desc' },
      select: {
        id: true, event_type: true, description: true, ip_address: true, created_at: true,
        user: { select: { full_name: true, email: true } },
        organization: { select: { name: true } },
      },
    }),
  ]);

  sendResponse(res, 200, { total, page, pages: Math.max(1, Math.ceil(total / limit)), logs, event_types: Object.keys(AuditEventType) });
});
