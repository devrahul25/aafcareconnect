/**
 * Welcome tour content.
 *
 * Menu steps are keyed by path and only shown for items actually in the user's
 * sidebar, so each role (including custom roles) gets a tour of its own menu.
 * When adding a sidebar item, add its description to MENU_STEPS.
 */

const ROLE_INTROS = {
  super_admin: {
    welcome: "You manage the whole platform. This short tour shows where to set up organisations, users and courses.",
    summary: "These cards show platform totals: organisations, active learners, revenue, compliance and subscriptions.",
  },
  org_admin: {
    welcome: "You manage your organisation. This short tour shows where to look after learners, staff, training and compliance.",
    summary: "These cards show your organisation at a glance, including active learners, expiring certificates and high-risk staff.",
  },
  manager: {
    welcome: "You support a team of learners. This short tour shows where to follow their training and compliance.",
    summary: "These cards cover your team: assigned learners, compliance, expiring certificates and pending reviews.",
  },
  trainer: {
    welcome: "You help deliver training. This short tour shows where to find your courses and updates.",
    summary: "These cards cover your training: courses, learners, completion and quiz scores.",
  },
  learner: {
    welcome: "This is where you complete your training. This short tour shows where everything is.",
    summary: "These cards show your progress: courses assigned, in progress and completed, plus your CPD hours.",
  },
};

const DEFAULT_INTRO = {
  welcome: "This short tour shows what each part of your menu is for.",
  summary: "These cards give you a quick summary each time you log in.",
};

const MENU_STEPS = {
  "/dashboard": ["Dashboard", "Your starting point. Come back here any time for an overview."],

  // Super admin
  "/superadmin/organisations": ["Organisations", "Add organisations, edit their details and choose which courses they can use."],
  "/superadmin/users": ["Platform Users", "Find and manage every user account across all organisations."],
  "/superadmin/course-library": ["Course Library", "Create and edit the course templates that you assign to organisations."],
  "/superadmin/subscriptions": ["Subscriptions", "See each organisation's plan, billing and limits."],
  "/superadmin/reports": ["Reports & Analytics", "See platform-wide figures and growth."],
  "/superadmin/audit-logs": ["Audit Logs", "See a record of activity across the platform."],
  "/superadmin/notifications": ["Notifications", "Manage announcements for platform users."],
  "/superadmin/settings": ["Platform Settings", "Configure how the platform works, including security and email templates."],

  // Organisation admin and staff
  "/orgadmin/learners": ["Learners", "Add learners, assign their training and check how they are doing."],
  "/orgadmin/staff": ["Staff", "See your organisation's staff, their roles and what they can access."],
  "/orgadmin/courses": ["Courses", "See the courses available to your organisation and who is taking them."],
  "/cpd-certificates": ["CPD & Certificates", "Track certificates, CPD hours and upcoming renewals."],
  "/pro-passport": ["Pro Passport", "View each member's professional record, with their training and compliance in one place."],
  "/compliance-hub": ["Compliance Hub", "Check mandatory training, expiring certificates, risks and Ofsted readiness."],
  "/orgadmin/reports": ["Reports", "Review learner progress, course completions and compliance."],
  "/admin": ["Administration", "Manage users, modules and alert settings for your organisation."],
  "/orgadmin/settings": ["Organisation Settings", "Update your organisation's profile, logo and certificate branding."],
  "/orgadmin/notifications": ["Notifications", "See alerts, learner activity and announcements."],

  // Learner
  "/learner/notifications": ["Notifications", "See new course assignments, due dates and achievements."],
  "/learner/learning": ["My Learning", "Open your assigned courses, carry on where you left off and review completed ones."],
};

/**
 * @param {{ role?: string, full_name?: string } | null} user
 * @param {string[]} menuPaths paths of the sidebar items this user can see, in order
 * @returns {{ target: string | null, title: string, text: string }[]}
 */
export function buildTourSteps(user, menuPaths) {
  const intro = ROLE_INTROS[user?.role] || DEFAULT_INTRO;
  const firstName = user?.full_name?.trim().split(/\s+/)[0];

  return [
    { target: null, title: firstName ? `Welcome, ${firstName}` : "Welcome", text: intro.welcome },
    { target: "dashboard-summary", title: "Your summary", text: intro.summary },
    ...menuPaths
      .filter((path) => MENU_STEPS[path])
      .map((path) => ({ target: `nav:${path}`, title: MENU_STEPS[path][0], text: MENU_STEPS[path][1] })),
    {
      target: "profile-menu",
      title: "Your profile menu",
      text: "Sign out from here. You can also choose “Take the tour” to see this again.",
    },
  ];
}
