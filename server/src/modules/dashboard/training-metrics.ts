import { prisma } from '../../config/database';
import { isLearnerRole } from '../auth/authorization.middleware';
import { coursesRepository } from '../courses/courses.repository';
import { computeCertificateExpiry } from '../../shared/utils/date';

/**
 * Every training figure in the platform comes from this file, so all dashboards, reports
 * and the Compliance Hub agree with each other.
 *
 * Compliance = assigned courses completed with an in-date certificate / all assigned courses.
 * Only active people and published courses count.
 */

export const EXPIRING_WITHIN_DAYS = 90;
/** Below this compliance a person counts as high risk. */
export const HIGH_RISK_BELOW = 75;

const DAY = 24 * 60 * 60 * 1000;
const STAFF_ROLES = ['super_admin', 'org_admin', 'manager', 'trainer'];

const groupByUser = <T extends { user_id: string }>(items: T[]): Map<string, T[]> => {
    const groups = new Map<string, T[]>();
    for (const item of items) {
        const group = groups.get(item.user_id);
        if (group) group.push(item);
        else groups.set(item.user_id, [item]);
    }
    return groups;
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type CourseState = 'current' | 'expired' | 'failed' | 'in_progress' | 'not_started';
export type PersonStatus = 'compliant' | 'attention' | 'high_risk' | 'no_courses';

export interface TrainingScope {
    organizationId?: string;
    /** Limits the figures to these people. An empty list means nobody. */
    userIds?: string[];
    /** Lists that also show suspended or invited people need their figures too. */
    includeInactive?: boolean;
}

const key = (title?: string | null) => (title || '').trim().toLowerCase();
const percent = (part: number, whole: number) => (whole === 0 ? null : Math.round((part / whole) * 100));
const round1 = (n: number) => Math.round(n * 10) / 10;
const average = (values: number[]) =>
    values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : null;

export const courseHours = (course: any): number => {
    if (Number(course?.cpd_hours) > 0) return Number(course.cpd_hours);
    return Number(course?.duration_minutes) > 0 ? round1(Number(course.duration_minutes) / 60) : 0;
};

export const isCertificateExpired = (c: { expiry_date: Date | null; status: string }, now = new Date()) =>
    c.expiry_date ? c.expiry_date <= now : c.status === 'EXPIRED';

export const isCertificateExpiring = (c: { expiry_date: Date | null; status: string }, now = new Date()) =>
    !isCertificateExpired(c, now) &&
    Boolean(c.expiry_date) &&
    c.expiry_date!.getTime() - now.getTime() <= EXPIRING_WITHIN_DAYS * DAY;

const readableRole = (name: string) => name.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

/** Loads people, their courses and certificates, and works out where each of them stands. */
export async function loadTraining(scope: TrainingScope) {
    const now = new Date();
    const orgFilter = scope.organizationId ? { organization_id: scope.organizationId } : {};

    const validCourse = await coursesRepository.getValidOrgCourseWhere(scope.organizationId || '', { publishedOnly: true });
    if (!scope.organizationId) validCourse.organization_id = { not: null };

    const users = await prisma.user.findMany({
        where: {
            ...orgFilter,
            ...(scope.includeInactive ? {} : { status: 'ACTIVE' as const }),
            deleted_at: null,
            organization: { deleted_at: null },
            ...(scope.userIds ? { id: { in: scope.userIds } } : {}),
        },
        select: {
            id: true,
            full_name: true,
            email: true,
            organization_id: true,
            last_login_at: true,
            created_at: true,
            organization: { select: { name: true } },
            user_roles: { select: { role: { select: { name: true } } } },
        },
        orderBy: { full_name: 'asc' },
    });
    const byUser = { user: { id: { in: users.map((u) => u.id) } } };

    const [enrolments, records] = await Promise.all([
        prisma.courseEnrolment.findMany({
            where: { ...orgFilter, ...byUser, course: validCourse },
            include: {
                course: {
                    select: {
                        id: true, title: true, level: true, certificate_title: true, certificate_enabled: true, category: true,
                        thumbnail_url: true, cpd_hours: true, duration_minutes: true, expiry_months: true, mandatory: true,
                    },
                },
                lesson_progress: { select: { lesson_type: true, status: true, quiz_score: true, time_spent: true, last_viewed_at: true } },
            },
            orderBy: { updated_at: 'desc' },
        }),
        prisma.cPDCertificate.findMany({ where: { ...orgFilter, ...byUser }, orderBy: { expiry_date: 'asc' } }),
    ]);

    const certificateByTitle = new Map(records.map((c) => [`${c.user_id}:${key(c.title)}`, c]));
    const findCertificate = (userId: string, course: { title: string; certificate_title: string | null }) =>
        certificateByTitle.get(`${userId}:${key(course.certificate_title)}`) ||
        certificateByTitle.get(`${userId}:${key(course.title)}`);

    const courses = enrolments.map((e) => {
        const certificate = findCertificate(e.user_id, e.course);
        const completed = e.status === 'COMPLETED';
        const completedAt = completed ? e.completed_date || e.updated_at : null;
        // Courses without a certificate have nothing that can run out
        const expiry = !completedAt || e.course.certificate_enabled === false
            ? null
            : certificate
            ? certificate.expiry_date
            : computeCertificateExpiry(completedAt, e.course.expiry_months);

        const quizzes = e.lesson_progress.filter((p) => p.lesson_type === 'QUIZ');
        const failedQuiz = quizzes.find((p) => p.status !== 'COMPLETED' && p.quiz_score !== null);

        let state: CourseState;
        if (completed) state = expiry && expiry <= now ? 'expired' : 'current';
        else if (failedQuiz || e.status === 'FAILED') state = 'failed';
        else if (e.status === 'IN_PROGRESS' || e.progress_percent > 0) state = 'in_progress';
        else state = 'not_started';

        return {
            id: e.id,
            user_id: e.user_id,
            organization_id: e.organization_id,
            course: e.course,
            state,
            progress: completed ? 100 : e.progress_percent,
            score: completed ? e.score : null,
            failed_score: failedQuiz?.quiz_score ?? null,
            minutes: Math.round(e.lesson_progress.reduce((sum, p) => sum + p.time_spent, 0) / 60),
            assigned_at: e.enrolled_date,
            completed_at: completedAt,
            expires_at: expiry,
            updated_at: e.updated_at,
            // Hours of a finished course count once: through its certificate when there is one
            extra_hours: completed && !certificate && e.course.certificate_enabled === false ? courseHours(e.course) : 0,
            needs_certificate: completed && !certificate && e.course.certificate_enabled !== false,
        };
    });

    // Learners can open a certificate for every completed course, also when it has no record of its own
    const certificates = [
        ...records.map((c) => ({
            id: c.id, code: `CERT-${c.id.slice(0, 8).toUpperCase()}`, recorded: true, user_id: c.user_id, title: c.title,
            provider: c.provider, category: c.category || 'General', level: null as string | null, cpd_hours: c.cpd_hours || 0,
            issue_date: c.issue_date, expiry_date: c.expiry_date, status: c.status as string,
        })),
        ...courses
            .filter((c) => c.needs_certificate)
            .map((c) => ({
                id: c.id, code: `ENR-${c.id.slice(0, 8).toUpperCase()}`, recorded: false, user_id: c.user_id,
                title: (c.course.certificate_title || c.course.title).trim(), provider: 'AAF CareConnect' as string | null,
                category: c.course.category || 'General', level: c.course.level as string | null, cpd_hours: courseHours(c.course),
                issue_date: c.completed_at!, expiry_date: c.expires_at, status: 'VALID',
            })),
    ];

    const coursesByUser = groupByUser(courses);
    const certificatesByUser = groupByUser(certificates);

    const people = users.map((u) => {
        const own = coursesByUser.get(u.id) ?? [];
        const ownCertificates = certificatesByUser.get(u.id) ?? [];
        const roles = u.user_roles.map((r) => r.role.name.trim().toLowerCase().replace(/[\s-]+/g, '_'));
        const count = (state: CourseState) => own.filter((c) => c.state === state).length;
        const current = count('current');
        const compliance = percent(current, own.length);
        const expiredCertificates = ownCertificates.filter((c) => isCertificateExpired(c, now)).length;
        const expired = count('expired');

        let status: PersonStatus = 'attention';
        if (expired > 0 || expiredCertificates > 0 || (compliance !== null && compliance < HIGH_RISK_BELOW)) status = 'high_risk';
        else if (compliance === null) status = 'no_courses';
        else if (compliance === 100) status = 'compliant';

        const lastActivity = [u.last_login_at, ...own.map((c) => (c.progress > 0 ? c.updated_at : null))]
            .filter((d): d is Date => Boolean(d))
            .sort((a, b) => b.getTime() - a.getTime())[0] || null;

        return {
            id: u.id,
            name: u.full_name || u.email,
            email: u.email,
            organization_id: u.organization_id,
            organization_name: u.organization.name,
            role: readableRole(roles.find((r) => STAFF_ROLES.includes(r)) || roles[0] || 'learner'),
            is_staff: roles.some((r) => !isLearnerRole(r)),
            assigned: own.length,
            current,
            expired,
            failed: count('failed'),
            in_progress: count('in_progress'),
            not_started: count('not_started'),
            compliance,
            status,
            mandatory_percent: percent(
                own.filter((c) => c.course.mandatory && c.state === 'current').length,
                own.filter((c) => c.course.mandatory).length
            ),
            average_score: average(own.map((c) => c.score).filter((s): s is number => s !== null)),
            cpd_hours: round1(
                ownCertificates.reduce((sum, c) => sum + c.cpd_hours, 0) + own.reduce((sum, c) => sum + c.extra_hours, 0)
            ),
            certificates: ownCertificates.length,
            expiring_certificates: ownCertificates.filter((c) => isCertificateExpiring(c, now)).length,
            expired_certificates: expiredCertificates,
            last_activity: lastActivity,
        };
    });

    return { now, people, courses, certificates };
}

export type Training = Awaited<ReturnType<typeof loadTraining>>;

/** The first day of each of the last `count` months, or of the next ones when `ahead` is set. */
function monthList(now: Date, count: number, ahead = false) {
    return Array.from({ length: count }, (_, i) => {
        const start = new Date(now.getFullYear(), now.getMonth() + (ahead ? i : i - count + 1), 1);
        const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
        // The year is needed only when the same month name could appear twice
        const label = count > 11 ? `${MONTHS[start.getMonth()]} ${String(start.getFullYear()).slice(2)}` : MONTHS[start.getMonth()];
        return { label, start, end };
    });
}

const within = (date: Date | null, m: { start: Date; end: Date }) => Boolean(date) && date! >= m.start && date! < m.end;

export function monthlyGrowth(dates: Date[], months: number, now = new Date()) {
    return monthList(now, months).map((m) => ({
        month: m.label,
        added: dates.filter((d) => within(d, m)).length,
        total: dates.filter((d) => d < m.end).length,
    }));
}

/** Turns loaded training into the figures shown on a dashboard or report. */
export function summariseTraining({ now, people, courses, certificates }: Training, months = 6) {
    const count = (state: CourseState) => courses.filter((c) => c.state === state).length;
    const names = new Map(people.map((p) => [p.id, p.name]));
    const current = count('current');
    const [lastMonth, thisMonth] = monthList(now, 2);

    const groupBy = (keyOf: (c: Training['courses'][number]) => string) => {
        const groups = new Map<string, Training['courses']>();
        for (const c of courses) groups.set(keyOf(c), [...(groups.get(keyOf(c)) || []), c]);
        return [...groups.entries()];
    };

    return {
        people: {
            total: people.length,
            learners: people.filter((p) => !p.is_staff).length,
            staff: people.filter((p) => p.is_staff).length,
            compliant: people.filter((p) => p.status === 'compliant').length,
            attention: people.filter((p) => p.status === 'attention').length,
            high_risk: people.filter((p) => p.status === 'high_risk').length,
            no_courses: people.filter((p) => p.status === 'no_courses').length,
        },
        compliance: { percent: percent(current, courses.length), current, assigned: courses.length },
        states: {
            current,
            in_progress: count('in_progress'),
            not_started: count('not_started'),
            failed: count('failed'),
            expired: count('expired'),
        },
        completions: {
            total: current + count('expired'),
            this_month: courses.filter((c) => within(c.completed_at, thisMonth)).length,
            last_month: courses.filter((c) => within(c.completed_at, lastMonth)).length,
        },
        average_score: average(courses.map((c) => c.score).filter((s): s is number => s !== null)),
        cpd_hours: round1(people.reduce((sum, p) => sum + p.cpd_hours, 0)),
        certificates: {
            total: certificates.length,
            expiring: certificates.filter((c) => isCertificateExpiring(c, now)).length,
            expired: certificates.filter((c) => isCertificateExpired(c, now)).length,
        },
        trend: monthList(now, months).map((m) => ({
            month: m.label,
            assigned: courses.filter((c) => within(c.assigned_at, m)).length,
            completed: courses.filter((c) => within(c.completed_at, m)).length,
        })),
        expiry_timeline: monthList(now, 6, true).map((m) => ({
            month: m.label,
            expiring: certificates.filter((c) => !isCertificateExpired(c, now) && within(c.expiry_date, m)).length,
        })),
        categories: groupBy((c) => c.course.category || 'General')
            .map(([label, list]) => {
                const done = list.filter((c) => c.state === 'current').length;
                return { label, assigned: list.length, current: done, percent: percent(done, list.length)! };
            })
            .sort((a, b) => a.percent - b.percent || b.assigned - a.assigned),
        courses: groupBy((c) => c.course.id)
            .map(([id, list]) => {
                const done = list.filter((c) => c.state === 'current').length;
                const finished = list.filter((c) => c.completed_at);
                const timed = list.filter((c) => c.minutes > 0);
                return {
                    id,
                    title: list[0].course.title,
                    category: list[0].course.category || 'General',
                    assigned: list.length,
                    completed: finished.length,
                    current: done,
                    failed: list.filter((c) => c.state === 'failed').length,
                    percent: percent(done, list.length)!,
                    average_score: average(list.map((c) => c.score).filter((s): s is number => s !== null)),
                    average_minutes: average(timed.map((c) => c.minutes)),
                };
            })
            .sort((a, b) => b.assigned - a.assigned || a.title.localeCompare(b.title)),
        needs_help: courses
            .filter((c) => c.state === 'failed')
            .map((c) => ({ id: c.id, user_id: c.user_id, name: names.get(c.user_id), course: c.course.title, score: c.failed_score })),
        certificate_list: certificates
            .map((c) => ({
                id: c.id,
                user_id: c.user_id,
                name: names.get(c.user_id) || '',
                code: c.code,
                recorded: c.recorded,
                title: c.title,
                provider: c.provider,
                category: c.category,
                level: c.level,
                cpd_hours: c.cpd_hours,
                issued: c.issue_date,
                expiry: c.expiry_date,
                days_left: c.expiry_date ? Math.ceil((c.expiry_date.getTime() - now.getTime()) / DAY) : null,
                status: isCertificateExpired(c, now) ? 'expired' : isCertificateExpiring(c, now) ? 'expiring' : 'valid',
            }))
            .sort((a, b) => (a.days_left ?? Infinity) - (b.days_left ?? Infinity)),
    };
}

/** The latest things people did, newest first. */
export function recentTraining({ people, courses }: Training, limit = 8) {
    const names = new Map(people.map((p) => [p.id, p]));
    return courses
        .map((c) => {
            const person = names.get(c.user_id);
            const base = { id: c.id, name: person?.name || '', organization: person?.organization_name || '', course: c.course.title };
            if (c.completed_at) return { ...base, type: 'completed', score: c.score, at: c.completed_at };
            if (c.state === 'failed') return { ...base, type: 'failed', score: c.failed_score, at: c.updated_at };
            if (c.state === 'in_progress') return { ...base, type: 'started', score: null, at: c.updated_at };
            return { ...base, type: 'assigned', score: null, at: c.assigned_at };
        })
        .sort((a, b) => b.at.getTime() - a.at.getTime())
        .slice(0, limit);
}
