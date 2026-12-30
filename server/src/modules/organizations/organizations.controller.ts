import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { isSuperAdmin } from '../auth/super-admin.guard';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { firebaseAuth } from '../../config/firebase';
import { courseAccessService } from '../courses/course-access.service';
import { isLearnerRole } from '../auth/authorization.middleware';
import { AppError } from '../../shared/errors/AppError';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { sendResponse } from '../../shared/utils/response';
import { EmailService } from '../../shared/providers/email/email.service';

const emailService = new EmailService();

// --- Organization Types ---

export const getOrganizationTypes = async (req: Request, res: Response): Promise<void> => {
  try {
    const types = await prisma.organizationTypeOption.findMany({
      orderBy: { created_at: 'asc' }
    });
    res.status(200).json({ success: true, data: types });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const addOrganizationType = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: "Name is required" });
      return;
    }
    const newType = await prisma.organizationTypeOption.create({
      data: { name }
    });
    res.status(201).json({ success: true, data: newType });
  } catch (error: any) {
    if (error.code === 'P2002') {
      res.status(400).json({ success: false, error: "This organization type already exists" });
    } else {
      res.status(500).json({ success: false, error: error.message });
    }
  }
};

export const deleteOrganizationType = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    await prisma.organizationTypeOption.delete({
      where: { id: id as string }
    });
    res.status(204).send();
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const createOrganization = async (req: Request, res: Response): Promise<void> => {
  const {
    name, type, email, phone, website, logo_url, certificate_logo_url,
    address, city, county, country, postcode,
    registration_number, ofsted_number,
    admin_name, admin_phone, admin_job_title,
    plan, trial_or_paid, max_learners, max_staff,
    assigned_template_ids = []
  } = req.body;
  const admin_email = String(req.body.admin_email || '').trim().toLowerCase();

  try {
    if (!admin_email) {
      res.status(400).json({ error: 'The administrator email is required.' });
      return;
    }

    // 1. Validate Email Uniqueness (Organization Admin)
    const existingUser = await prisma.user.findFirst({
      where: { email: { equals: admin_email, mode: 'insensitive' } }
    });
    if (existingUser) {
      res.status(400).json({ error: 'Email already exists for another user.' });
      return;
    }

    // 2. Generate secure temporary password & hash it
    const tempPassword = Math.random().toString(36).slice(-8) + 'A1!'; // e.g., "x8j92kA1!"
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    // 2.5 Create user in Firebase Auth
    const firebaseRecord = await firebaseAuth.createUser({
      email: admin_email,
      password: tempPassword,
      displayName: admin_name
    });

    // 3. Execute Transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create Organization
      const organization = await tx.organization.create({
        data: {
          name,
          type,
          email,
          phone,
          website,
          logo_url,
          certificate_logo_url,
          address,
          city,
          county,
          country,
          postcode,
          registration_number,
          ofsted_number,
          status: trial_or_paid === 'TRIAL' ? 'TRIAL' : 'ACTIVE',
        }
      });

      // Create Admin User
      const user = await tx.user.create({
        data: {
          firebase_uid: firebaseRecord.uid, // Use actual Firebase UID
          email: admin_email,
          full_name: admin_name,
          phone: admin_phone,
          password_hash: passwordHash,
          organization_id: organization.id,
          status: 'ACTIVE',
        }
      });

      // Create Subscription
      const subscription = await tx.subscription.create({
        data: {
          organization_id: organization.id,
          plan: plan,
          status: 'ACTIVE',
          max_learners: max_learners || 50,
          max_staff: max_staff || 10,
        }
      });

      // Define Role Permissions
      const ROLE_PERMISSIONS: Record<string, { resource: string; action: string }[]> = {
        org_admin: [
          { resource: 'admin',        action: 'manage' },
          { resource: 'users',        action: 'manage' },
          { resource: 'users',        action: 'read' },
          { resource: 'users',        action: 'approve' },
          { resource: 'courses',      action: 'manage' },
          { resource: 'courses',      action: 'read' },
          { resource: 'certificates', action: 'read' },
          { resource: 'compliance',   action: 'create' },
          { resource: 'compliance',   action: 'read' },
          { resource: 'compliance',   action: 'update' },
          { resource: 'compliance',   action: 'delete' },
          { resource: 'storage',      action: 'upload' },
          { resource: 'storage',      action: 'read' },
        ],
        manager: [
          { resource: 'users',        action: 'read' },
          { resource: 'users',        action: 'update' },
          { resource: 'courses',      action: 'read' },
          { resource: 'certificates', action: 'read' },
          { resource: 'compliance',   action: 'read' },
          { resource: 'compliance',   action: 'update' },
          { resource: 'storage',      action: 'read' },
        ],
        trainer: [
          { resource: 'courses',      action: 'create' },
          { resource: 'courses',      action: 'read' },
          { resource: 'courses',      action: 'update' },
          { resource: 'storage',      action: 'upload' },
          { resource: 'storage',      action: 'read' },
        ],
        learner: [
          { resource: 'courses',      action: 'read' },
          { resource: 'compliance',   action: 'read' },
          { resource: 'storage',      action: 'read' },
        ]
      };

      // Ensure all required baseline permissions exist in DB before linking roles
      const uniquePermKeys = new Map<string, { resource: string; action: string }>();
      for (const perms of Object.values(ROLE_PERMISSIONS)) {
        for (const p of perms) {
          uniquePermKeys.set(`${p.resource}:${p.action}`, p);
        }
      }
      for (const p of uniquePermKeys.values()) {
        await tx.permission.upsert({
          where: { resource_action: { resource: p.resource, action: p.action } },
          update: {},
          create: {
            resource: p.resource,
            action: p.action,
            description: `${p.action} ${p.resource}`,
          },
        });
      }

      // Fetch all system permissions once
      const allPermissions = await tx.permission.findMany();

      // Create standard roles for this organization and assign permissions
      const rolesToCreate = [
        { name: 'org_admin', description: 'Organization Administrator' },
        { name: 'manager', description: 'Manager' },
        { name: 'trainer', description: 'Trainer' },
        { name: 'learner', description: 'Learner' }
      ];

      let orgAdminRoleId = '';

      for (const roleDef of rolesToCreate) {
        // Find matching permission IDs for this role
        const rolePerms = ROLE_PERMISSIONS[roleDef.name] || [];
        const matchingPermIds = allPermissions
          .filter(p => rolePerms.some(rp => rp.resource === p.resource && rp.action === p.action))
          .map(p => ({ permission_id: p.id }));

        const createdRole = await tx.role.create({
          data: {
            organization_id: organization.id,
            name: roleDef.name,
            description: roleDef.description,
            is_system: true,
            permissions: {
              create: matchingPermIds
            }
          }
        });

        if (roleDef.name === 'org_admin') {
          orgAdminRoleId = createdRole.id;
        }
      }

      // Assign org_admin role to the created user
      await tx.userRole.create({
        data: {
          user_id: user.id,
          role_id: orgAdminRoleId
        }
      });

      return { organization, user, subscription };
    });

    // 4. Assign selected course templates to the new organization
    let coursesFailed = false;
    if (assigned_template_ids && assigned_template_ids.length > 0) {
      try {
        await courseAccessService.give(result.organization.id, assigned_template_ids, result.user.id);
      } catch (err) {
        // The organisation exists by now, so report it and let the super admin add them in its Courses tab
        console.error(`Failed to assign courses to organization ${result.organization.id}`, err);
        coursesFailed = true;
      }
    }

    try {
      const emailService = new EmailService();
      await emailService.sendOrganizationWelcomeEmail(admin_email, {
        name,
        admin_name,
        temp_password: tempPassword,
        org_id: `ORG-${result.organization.id.substring(0, 6).toUpperCase()}`
      });
      console.log("Organization welcome email sent to", admin_email);
    } catch (emailError) {
      console.error("Failed to send welcome email:", emailError);
      // We don't fail the request since the user/org is already created.
    }

    res.status(201).json({
      success: true,
      data: {
        organization: result.organization,
        admin: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.full_name
        },
        subscription: result.subscription,
        courses_failed: coursesFailed,
        tempPassword, // Returning just for the frontend prototype to show in the success modal/alert
        emailPreviewUrl: null
      }
    });
  } catch (error: any) {
    console.error('Create Organization Error:', error);
    res.status(500).json({ error: error.message || 'Failed to create organization' });
  }
};

export const listOrganizations = async (req: Request, res: Response): Promise<void> => {
  try {
    const organizations = await prisma.organization.findMany({
      include: {
        subscriptions: true,
        users: {
          where: {
            deleted_at: null,
          },
          orderBy: {
            created_at: 'asc'
          },
          take: 1,
        },
        courses: {
          select: {
            parent_template_id: true,
            status: true
          }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    // People in use, next to the limits of the plan
    const people = await prisma.user.findMany({
      where: { deleted_at: null, status: 'ACTIVE' },
      select: { organization_id: true, user_roles: { select: { role: { select: { name: true } } } } },
    });
    const counts = new Map<string, { learners: number; staff: number }>();
    for (const person of people) {
      const count = counts.get(person.organization_id) ?? { learners: 0, staff: 0 };
      if (person.user_roles.every((ur) => isLearnerRole(ur.role.name))) count.learners++;
      else count.staff++;
      counts.set(person.organization_id, count);
    }

    res.status(200).json({
      success: true,
      data: organizations.map((o) => ({ ...o, people: counts.get(o.id) ?? { learners: 0, staff: 0 } })),
    });
  } catch (error: any) {
    console.error('List Organizations Error:', error);
    res.status(500).json({ error: 'Failed to list organizations' });
  }
};

export const updateOrganization = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { 
      name, email, phone, status, assigned_template_ids,
      logo_url, certificate_logo_url, website, address, city, county, country, postcode, registration_number
    } = req.body;

    // The administrator's login email is separate from the contact email, and only a super admin can
    // change it. It is done first, so a refused change leaves everything else as it was.
    const { admin_user_id, admin_email } = req.body;
    if (isSuperAdmin(req) && admin_user_id && typeof admin_email === 'string' && admin_email.trim()) {
      const cleanEmail = admin_email.trim().toLowerCase();
      const adminUser = await prisma.user.findFirst({
        where: {
          id: String(admin_user_id),
          organization_id: id as string,
          deleted_at: null,
          // Never a super admin: whoever controls the new address could reset the password
          NOT: { user_roles: { some: { role: { name: 'super_admin' } } } },
        },
      });

      if (adminUser && adminUser.email.toLowerCase() !== cleanEmail) {
        const taken = await prisma.user.findFirst({
          where: { email: { equals: cleanEmail, mode: 'insensitive' }, id: { not: adminUser.id } },
        });
        if (taken) {
          res.status(409).json({ success: false, error: 'That login email already belongs to another user.' });
          return;
        }
        if (adminUser.firebase_uid) {
          try {
            await firebaseAuth.updateUser(adminUser.firebase_uid, { email: cleanEmail });
          } catch (firebaseErr: any) {
            if (firebaseErr.code !== 'auth/user-not-found') throw firebaseErr;
          }
        }
        await prisma.user.update({ where: { id: adminUser.id }, data: { email: cleanEmail } });
      }
    }

    const organization = await prisma.organization.update({
      where: { id: id as string },
      data: {
        name,
        email,
        phone,
        status,
        logo_url,
        certificate_logo_url,
        website,
        address,
        city,
        county,
        country,
        postcode,
        registration_number,
      }
    });

    if (Array.isArray(assigned_template_ids)) {
      await courseAccessService.set(id as string, assigned_template_ids, req.user?.id);
    }

    // Return the updated organization with users, subscriptions, and courses included
    const updatedOrg = await prisma.organization.findUnique({
      where: { id: id as string },
      include: {
        subscriptions: true,
        users: {
          take: 1,
          orderBy: { created_at: 'asc' }
        },
        courses: {
          select: {
            parent_template_id: true,
            status: true
          }
        }
      }
    });

    res.status(200).json({ success: true, data: updatedOrg || organization });
  } catch (error: any) {
    console.error('Update Organization Error:', error);
    res.status(error instanceof AppError ? error.statusCode : 500).json({ error: error.message || 'Failed to update organization' });
  }
};

export const deleteOrganization = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    // 1. Fetch all users belonging to this organization to delete from Firebase Auth
    const users = await prisma.user.findMany({
      where: { organization_id: id as string }
    });

    // 2. Delete users from Firebase Auth
    for (const user of users) {
      if (user.firebase_uid) {
        try {
          await firebaseAuth.deleteUser(user.firebase_uid);
        } catch (firebaseErr: any) {
          // If user doesn't exist in Firebase, ignore and continue
          if (firebaseErr.code !== 'auth/user-not-found') {
            console.error(`Failed to delete Firebase user ${user.firebase_uid}:`, firebaseErr);
          }
        }
      }
    }

    // 3. Delete from PostgreSQL in a transaction
    // Because of onDelete: Restrict for Organization -> User, and self-referencing foreign keys, we MUST clean up first.
    await prisma.$transaction(async (tx) => {
      // Clear cyclic references that default to Restrict
      await tx.user.updateMany({
        where: { organization_id: id as string },
        data: { approved_by: null }
      });

      await tx.fosterCarer.updateMany({
        where: { organization_id: id as string },
        data: { ssw_id: null }
      });

      // Delete child models that have Restrict constraints
      await tx.course.deleteMany({
        where: { organization_id: id as string }
      });

      await tx.user.deleteMany({
        where: { organization_id: id as string }
      });
      
      await tx.organization.delete({
        where: { id: id as string }
      });
    });

    res.status(200).json({ success: true, message: 'Organization deleted successfully' });
  } catch (error: any) {
    console.error('Delete Organization Error:', error);
    res.status(500).json({ error: error.message || 'Failed to delete organization' });
  }
};

export const getOrganization = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const organization = await prisma.organization.findUnique({
      where: { id: id as string }
    });
    if (!organization) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }
    res.status(200).json({ success: true, data: organization });
  } catch (error: any) {
    console.error('Get Organization Error:', error);
    res.status(500).json({ error: 'Failed to get organization' });
  }
};

// --- Courses an organisation may use (super admin only) ---

export const listOrganizationCourses = asyncHandler(async (req: Request, res: Response) => {
  sendResponse(res, 200, await courseAccessService.list(req.params.id as string));
});

const readTemplateIds = (req: Request): string[] => {
  const ids = req.body?.template_ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 500 || ids.some((id) => typeof id !== 'string')) {
    throw new AppError('Choose at least one course', 400, 'VALIDATION_ERROR');
  }
  return ids;
};

export const giveOrganizationCourses = asyncHandler(async (req: Request, res: Response) => {
  sendResponse(res, 200, await courseAccessService.give(req.params.id as string, readTemplateIds(req), req.user?.id));
});

export const takeOrganizationCourses = asyncHandler(async (req: Request, res: Response) => {
  sendResponse(res, 200, await courseAccessService.take(req.params.id as string, readTemplateIds(req)));
});
