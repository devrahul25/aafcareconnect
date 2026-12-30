import { prisma } from '../../config/database';
import { Prisma } from '@prisma/client';

export class CoursesRepository {
  async getActiveTemplateIds(): Promise<string[]> {
    const templates = await prisma.course.findMany({
      where: {
        organization_id: null,
        is_template: true,
        deleted_at: null,
        status: { not: 'ARCHIVED' },
      },
      select: { id: true },
    });
    return templates.map((t) => t.id);
  }

  async getValidOrgCourseWhere(
    organizationId: string,
    options?: { status?: string; category?: string; publishedOnly?: boolean },
  ): Promise<Prisma.CourseWhereInput> {
    const activeTemplateIds = await this.getActiveTemplateIds();
    const where: Prisma.CourseWhereInput = {
      organization_id: organizationId,
      deleted_at: null,
      is_template: false,
      parent_template_id: { in: activeTemplateIds },
      status: options?.publishedOnly
        ? 'PUBLISHED'
        : options?.status
        ? (options.status as any)
        : { not: 'ARCHIVED' },
      NOT: {
        AND: [
          { description: 'Statutory training module assigned via Compliance Hub.' },
          { sections: { none: {} } },
        ],
      },
    };
    if (options?.category) where.category = options.category;
    return where;
  }

  async findAll(organizationId: string | null, filter?: { status?: string; category?: string }) {
    if (organizationId !== null) {
      await this.syncStaleOrgCourses(organizationId);
      const where = await this.getValidOrgCourseWhere(organizationId, {
        status: filter?.status,
        category: filter?.category,
      });
      return prisma.course.findMany({
        where,
        include: {
          _count: {
            select: {
              enrolments: {
                where: {
                  user: { deleted_at: null },
                },
              },
            },
          },
        },
        orderBy: { sort_order: 'asc' },
      });
    }

    const where: Prisma.CourseWhereInput = { organization_id: organizationId, deleted_at: null };
    if (filter?.status) where.status = filter.status as any;
    if (filter?.category) where.category = filter.category;

    return prisma.course.findMany({
      where,
      orderBy: { sort_order: 'asc' },
    });
  }

  async findById(organizationId: string | null, id: string) {
    return prisma.course.findFirst({
      where: { id, organization_id: organizationId },
      include: {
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
                  include: { answers: { orderBy: { sort_order: 'asc' } } }
                }
              }
            },
          },
        },
      },
    });
  }

  async create(organizationId: string | null, data: any, userId?: string) {
    return prisma.course.create({
      data: {
        ...data,
        expiry_months: data.expiry_months ?? 12,
        organization_id: organizationId,
        created_by: userId,
        updated_by: userId,
      },
    });
  }

  async update(organizationId: string | null, id: string, data: any, userId?: string) {
    return prisma.course.update({
      where: { id, organization_id: organizationId },
      data: {
        ...data,
        updated_by: userId,
      },
    });
  }

  async duplicate(organizationId: string | null, id: string, userId?: string) {
    const original = await this.findById(organizationId, id);
    if (!original) return null;

    return prisma.course.create({
      data: {
        organization_id: original.organization_id,
        title: original.title + ' (Copy)',
        description: original.description,
        category: original.category,
        level: original.level,
        duration_minutes: original.duration_minutes,
        thumbnail_url: original.thumbnail_url,
        pass_mark: original.pass_mark,
        is_template: original.is_template,
        parent_template_id: original.parent_template_id,
        version: original.version,
        certificate_enabled: original.certificate_enabled,
        certificate_title: original.certificate_title,
        cpd_hours: original.cpd_hours,
        expiry_months: original.expiry_months,
        auto_issue: original.auto_issue,
        allow_retake: original.allow_retake,
        status: 'DRAFT',
        mandatory: original.mandatory,
        target_roles: original.target_roles,
        resources: (original.resources as any) ?? [],
        sort_order: original.sort_order,
        created_by: userId,
        updated_by: userId,
        sections: {
          create: original.sections.map(section => ({
            organization_id: original.organization_id,
            title: section.title,
            type: section.type,
            sort_order: section.sort_order,
            videos: {
              create: section.videos.map(v => ({
                organization_id: original.organization_id,
                title: v.title,
                s3_key: v.s3_key,
                cloudfront_url: v.cloudfront_url,
                duration_secs: v.duration_secs,
                thumbnail_url: v.thumbnail_url,
                transcript: v.transcript,
                sort_order: v.sort_order,
              }))
            },
            documents: {
              create: section.documents.map(d => ({
                organization_id: original.organization_id,
                title: d.title,
                s3_key: d.s3_key,
                file_type: d.file_type,
                file_size: d.file_size,
                sort_order: d.sort_order,
              }))
            },
            rich_text_lessons: {
              create: section.rich_text_lessons.map(r => ({
                organization_id: original.organization_id,
                title: r.title,
                content: r.content as any,
                sort_order: r.sort_order,
              }))
            },
            quizzes: {
              create: section.quizzes.map(q => ({
                organization_id: original.organization_id,
                title: q.title,
                pass_mark: q.pass_mark,
                time_limit: q.time_limit,
                sort_order: q.sort_order,
                questions: {
                  create: q.questions.map(qq => ({
                    organization_id: original.organization_id,
                    question: qq.question,
                    explanation: qq.explanation,
                    sort_order: qq.sort_order,
                    answers: {
                      create: qq.answers.map(qa => ({
                        organization_id: original.organization_id,
                        text: qa.text,
                        is_correct: qa.is_correct,
                        sort_order: qa.sort_order,
                      }))
                    }
                  }))
                }
              }))
            }
          }))
        }
      }
    });
  }

  async assignTemplate(orgId: string, templateId: string, userId?: string, db: Prisma.TransactionClient = prisma as any) {
    // 1. Fetch the global template (orgId = null)
    const original = await this.findById(null, templateId);
    if (!original || !original.is_template) return null;

    // 2. Duplicate it into the specific organization
    return db.course.create({
      data: {
        organization_id: orgId,
        title: original.title,
        description: original.description,
        category: original.category,
        level: original.level,
        duration_minutes: original.duration_minutes,
        thumbnail_url: original.thumbnail_url,
        pass_mark: original.pass_mark,
        is_template: false,
        parent_template_id: original.id,
        version: original.version,
        certificate_enabled: original.certificate_enabled,
        certificate_title: original.certificate_title,
        cpd_hours: original.cpd_hours,
        expiry_months: original.expiry_months,
        auto_issue: original.auto_issue,
        allow_retake: original.allow_retake,
        status: 'PUBLISHED',
        mandatory: original.mandatory,
        target_roles: original.target_roles,
        resources: (original.resources as any) ?? [],
        sort_order: original.sort_order,
        created_by: userId,
        updated_by: userId,
        sections: {
          create: original.sections.map(section => ({
            organization_id: orgId,
            title: section.title,
            type: section.type,
            sort_order: section.sort_order,
            videos: {
              create: section.videos.map(v => ({
                organization_id: orgId,
                title: v.title,
                s3_key: v.s3_key,
                cloudfront_url: v.cloudfront_url,
                duration_secs: v.duration_secs,
                thumbnail_url: v.thumbnail_url,
                transcript: v.transcript,
                sort_order: v.sort_order,
              }))
            },
            documents: {
              create: section.documents.map(d => ({
                organization_id: orgId,
                title: d.title,
                s3_key: d.s3_key,
                file_type: d.file_type,
                file_size: d.file_size,
                sort_order: d.sort_order,
              }))
            },
            rich_text_lessons: {
              create: section.rich_text_lessons.map(r => ({
                organization_id: orgId,
                title: r.title,
                content: r.content as any,
                sort_order: r.sort_order,
              }))
            },
            quizzes: {
              create: section.quizzes.map(q => ({
                organization_id: orgId,
                title: q.title,
                pass_mark: q.pass_mark,
                time_limit: q.time_limit,
                sort_order: q.sort_order,
                questions: {
                  create: q.questions.map(qq => ({
                    organization_id: orgId,
                    question: qq.question,
                    explanation: qq.explanation,
                    sort_order: qq.sort_order,
                    answers: {
                      create: qq.answers.map(qa => ({
                        organization_id: orgId,
                        text: qa.text,
                        is_correct: qa.is_correct,
                        sort_order: qa.sort_order,
                      }))
                    }
                  }))
                }
              }))
            }
          }))
        }
      }
    });
  }


  async delete(organizationId: string | null, id: string) {
    if (organizationId === null) {
      return prisma.$transaction(async (tx) => {
        await tx.course.deleteMany({
          where: { parent_template_id: id },
        });
        return tx.course.delete({
          where: { id, organization_id: organizationId },
        });
      });
    }
    return prisma.course.delete({
      where: { id, organization_id: organizationId },
    });
  }

  // Sections
  async createSection(organizationId: string | null, courseId: string, data: any) {
    return prisma.courseSection.create({
      data: { ...data, course_id: courseId, organization_id: organizationId },
    });
  }

  async updateSection(organizationId: string | null, id: string, data: any) {
    return prisma.courseSection.update({
      where: { id, organization_id: organizationId },
      data,
    });
  }

  async deleteSection(organizationId: string | null, id: string) {
    return prisma.courseSection.delete({ where: { id, organization_id: organizationId } });
  }

  async reorderSections(organizationId: string | null, courseId: string, sectionOrders: { id: string; sort_order: number }[]) {
    return prisma.$transaction(
      sectionOrders.map((item) =>
        prisma.courseSection.update({
          where: { id: item.id, course_id: courseId, organization_id: organizationId },
          data: { sort_order: item.sort_order },
        })
      )
    );
  }

  async reorderLessons(
    organizationId: string | null,
    sectionId: string,
    lessonOrders: { id: string; type: string; sort_order: number }[],
  ) {
    return prisma.$transaction(
      lessonOrders.map((item) => {
        if (item.type === 'VIDEO') {
          return prisma.video.updateMany({
            where: { id: item.id, section_id: sectionId, organization_id: organizationId },
            data: { sort_order: item.sort_order },
          });
        }
        if (item.type === 'DOCUMENT' || item.type === 'DOWNLOAD') {
          return prisma.document.updateMany({
            where: { id: item.id, section_id: sectionId, organization_id: organizationId },
            data: { sort_order: item.sort_order },
          });
        }
        if (item.type === 'RICH_TEXT' || item.type === 'EXTERNAL_LINK') {
          return prisma.richTextLesson.updateMany({
            where: { id: item.id, section_id: sectionId, organization_id: organizationId },
            data: { sort_order: item.sort_order },
          });
        }
        return prisma.quiz.updateMany({
          where: { id: item.id, section_id: sectionId, organization_id: organizationId },
          data: { sort_order: item.sort_order },
        });
      }),
    );
  }

  // Videos
  async createVideo(organizationId: string | null, sectionId: string, data: any) {
    return prisma.video.create({ data: { ...data, section_id: sectionId, organization_id: organizationId } });
  }

  async updateVideo(organizationId: string | null, id: string, data: any) {
    return prisma.video.update({ where: { id, organization_id: organizationId }, data });
  }

  async deleteVideo(organizationId: string | null, id: string) {
    return prisma.video.delete({ where: { id, organization_id: organizationId } });
  }

  // Documents
  async createDocument(organizationId: string | null, sectionId: string, data: any) {
    return prisma.document.create({ data: { ...data, section_id: sectionId, organization_id: organizationId } });
  }

  async updateDocument(organizationId: string | null, id: string, data: any) {
    return prisma.document.update({ where: { id, organization_id: organizationId }, data });
  }

  async deleteDocument(organizationId: string | null, id: string) {
    return prisma.document.delete({ where: { id, organization_id: organizationId } });
  }

  // Rich Text
  async createRichText(organizationId: string | null, sectionId: string, data: any) {
    return prisma.richTextLesson.create({ data: { ...data, section_id: sectionId, organization_id: organizationId } });
  }

  async updateRichText(organizationId: string | null, id: string, data: any) {
    return prisma.richTextLesson.update({ where: { id, organization_id: organizationId }, data });
  }

  async deleteRichText(organizationId: string | null, id: string) {
    return prisma.richTextLesson.delete({ where: { id, organization_id: organizationId } });
  }

  // Quizzes
  async createQuiz(organizationId: string | null, sectionId: string, data: any) {
    return prisma.quiz.create({ data: { ...data, section_id: sectionId, organization_id: organizationId } });
  }

  async updateQuiz(organizationId: string | null, id: string, data: any) {
    return prisma.quiz.update({ where: { id, organization_id: organizationId }, data });
  }

  async deleteQuiz(organizationId: string | null, id: string) {
    return prisma.quiz.delete({ where: { id, organization_id: organizationId } });
  }

  async findQuizById(organizationId: string | null, id: string) {
    return prisma.quiz.findFirst({
      where: { id, organization_id: organizationId },
      include: {
        section: { select: { course_id: true } },
        questions: {
          orderBy: { sort_order: 'asc' },
          include: { answers: { orderBy: { sort_order: 'asc' } } },
        },
      },
    });
  }

  // Quiz Questions
  async createQuizQuestion(organizationId: string | null, quizId: string, data: any) {
    return prisma.quizQuestion.create({
      data: { ...data, quiz_id: quizId, organization_id: organizationId },
      include: { answers: true },
    });
  }

  async updateQuizQuestion(organizationId: string | null, id: string, data: any) {
    return prisma.quizQuestion.update({
      where: { id, organization_id: organizationId },
      data,
      include: { answers: true },
    });
  }

  async deleteQuizQuestion(organizationId: string | null, id: string) {
    return prisma.quizQuestion.delete({ where: { id, organization_id: organizationId } });
  }

  // Quiz Answers
  async createQuizAnswer(organizationId: string | null, questionId: string, data: any) {
    return prisma.quizAnswer.create({
      data: { ...data, question_id: questionId, organization_id: organizationId },
    });
  }

  async updateQuizAnswer(organizationId: string | null, id: string, data: any) {
    if (data.is_correct === true) {
      const target = await prisma.quizAnswer.findUnique({ where: { id } });
      if (target) {
        await prisma.quizAnswer.updateMany({
          where: { question_id: target.question_id, organization_id: organizationId, id: { not: id } },
          data: { is_correct: false }
        });
      }
    }
    return prisma.quizAnswer.update({ where: { id, organization_id: organizationId }, data });
  }

  async deleteQuizAnswer(organizationId: string | null, id: string) {
    return prisma.quizAnswer.delete({ where: { id, organization_id: organizationId } });
  }

  // ─── Categories ────────────────────────────────────────────────────────────

  async findDistinctCategories(organizationId: string | null): Promise<string[]> {
    const rows = await prisma.course.findMany({
      where: { organization_id: organizationId, deleted_at: null },
      distinct: ['category'],
      select: { category: true },
      orderBy: { category: 'asc' },
    });
    return rows.map((r) => r.category).filter(Boolean);
  }

  async getCourseCountByCategory(organizationId: string | null, category: string): Promise<number> {
    return prisma.course.count({
      where: { organization_id: organizationId, category, deleted_at: null },
    });
  }

  async renameCategory(organizationId: string | null, oldName: string, newName: string): Promise<number> {
    const result = await prisma.course.updateMany({
      where: { organization_id: organizationId, category: oldName },
      data: { category: newName },
    });
    return result.count;
  }

  // ─── Template -> Organization Course Synchronization ──────────────────────

  private matchSyncItem<T extends { id: string; title?: string; sort_order: number }>(
    candidates: T[],
    usedIds: Set<string>,
    target: { title?: string; sort_order: number },
    fallbackIdx: number,
  ): T | undefined {
    const unused = candidates.filter((c) => !usedIds.has(c.id));
    if (unused.length === 0) return undefined;

    const exact = unused.find((c) => c.sort_order === target.sort_order && c.title === target.title);
    if (exact) return exact;

    if (target.title) {
      const byTitle = unused.find((c) => c.title === target.title);
      if (byTitle) return byTitle;
    }

    const byOrder = unused.find((c) => c.sort_order === target.sort_order);
    if (byOrder) return byOrder;

    const atIdx = candidates[fallbackIdx];
    if (atIdx && !usedIds.has(atIdx.id)) return atIdx;

    return unused[0];
  }

  private isCourseOutOfSync(template: any, child: any): boolean {
    if (
      template.title !== child.title ||
      template.description !== child.description ||
      template.category !== child.category ||
      template.level !== child.level ||
      template.duration_minutes !== child.duration_minutes ||
      template.thumbnail_url !== child.thumbnail_url ||
      template.pass_mark !== child.pass_mark ||
      template.certificate_enabled !== child.certificate_enabled ||
      template.certificate_title !== child.certificate_title ||
      template.cpd_hours !== child.cpd_hours ||
      template.expiry_months !== child.expiry_months ||
      template.auto_issue !== child.auto_issue ||
      template.allow_retake !== child.allow_retake ||
      template.mandatory !== child.mandatory ||
      template.sort_order !== child.sort_order ||
      JSON.stringify(template.resources ?? []) !== JSON.stringify(child.resources ?? [])
    ) {
      return true;
    }

    const tSections = template.sections || [];
    const cSections = child.sections || [];
    if (tSections.length !== cSections.length) return true;

    for (let i = 0; i < tSections.length; i++) {
      const ts = tSections[i];
      const cs = cSections[i];
      if (ts.title !== cs.title || ts.type !== cs.type || ts.sort_order !== cs.sort_order) return true;

      const tVideos = ts.videos || [];
      const cVideos = cs.videos || [];
      if (tVideos.length !== cVideos.length) return true;
      for (let j = 0; j < tVideos.length; j++) {
        const tv = tVideos[j];
        const cv = cVideos[j];
        if (
          tv.title !== cv.title ||
          tv.s3_key !== cv.s3_key ||
          (tv.cloudfront_url ?? null) !== (cv.cloudfront_url ?? null) ||
          (tv.duration_secs ?? null) !== (cv.duration_secs ?? null) ||
          (tv.transcript ?? null) !== (cv.transcript ?? null) ||
          tv.sort_order !== cv.sort_order
        ) {
          return true;
        }
      }

      const tDocs = ts.documents || [];
      const cDocs = cs.documents || [];
      if (tDocs.length !== cDocs.length) return true;
      for (let j = 0; j < tDocs.length; j++) {
        const td = tDocs[j];
        const cd = cDocs[j];
        if (
          td.title !== cd.title ||
          td.s3_key !== cd.s3_key ||
          td.file_type !== cd.file_type ||
          (td.file_size ?? null) !== (cd.file_size ?? null) ||
          td.sort_order !== cd.sort_order
        ) {
          return true;
        }
      }

      const tRich = ts.rich_text_lessons || [];
      const cRich = cs.rich_text_lessons || [];
      if (tRich.length !== cRich.length) return true;
      for (let j = 0; j < tRich.length; j++) {
        if (
          tRich[j].title !== cRich[j].title ||
          tRich[j].sort_order !== cRich[j].sort_order ||
          JSON.stringify(tRich[j].content) !== JSON.stringify(cRich[j].content)
        ) {
          return true;
        }
      }

      const tQuizzes = ts.quizzes || [];
      const cQuizzes = cs.quizzes || [];
      if (tQuizzes.length !== cQuizzes.length) return true;
      for (let j = 0; j < tQuizzes.length; j++) {
        const tq = tQuizzes[j];
        const cq = cQuizzes[j];
        if (
          tq.title !== cq.title ||
          tq.pass_mark !== cq.pass_mark ||
          (tq.time_limit ?? null) !== (cq.time_limit ?? null) ||
          tq.sort_order !== cq.sort_order
        ) {
          return true;
        }
        const tQs = tq.questions || [];
        const cQs = cq.questions || [];
        if (tQs.length !== cQs.length) return true;
        for (let k = 0; k < tQs.length; k++) {
          if (
            tQs[k].question !== cQs[k].question ||
            (tQs[k].explanation ?? null) !== (cQs[k].explanation ?? null) ||
            (tQs[k].answers || []).length !== (cQs[k].answers || []).length
          ) {
            return true;
          }
          for (let a = 0; a < (tQs[k].answers || []).length; a++) {
            const ta = tQs[k].answers[a];
            const ca = cQs[k].answers[a];
            if (ta.text !== ca.text || ta.is_correct !== ca.is_correct) return true;
          }
        }
      }
    }

    return false;
  }

  private async syncSingleChildCourse(template: any, child: any) {
    const orgId = child.organization_id as string;
    if (!orgId) return;

    await prisma.$transaction(async (tx) => {
      await tx.course.update({
        where: { id: child.id },
        data: {
          title: template.title,
          description: template.description,
          category: template.category,
          level: template.level,
          duration_minutes: template.duration_minutes,
          thumbnail_url: template.thumbnail_url,
          pass_mark: template.pass_mark,
          certificate_enabled: template.certificate_enabled,
          certificate_title: template.certificate_title,
          cpd_hours: template.cpd_hours,
          expiry_months: template.expiry_months,
          auto_issue: template.auto_issue,
          allow_retake: template.allow_retake,
          mandatory: template.mandatory,
          target_roles: template.target_roles,
          resources: (template.resources as any) ?? [],
          sort_order: template.sort_order,
        },
      });

      const usedSectionIds = new Set<string>();
      const cSections = child.sections || [];
      const tSections = template.sections || [];

      for (let sIdx = 0; sIdx < tSections.length; sIdx++) {
        const ts = tSections[sIdx];
        const cs = this.matchSyncItem<any>(cSections, usedSectionIds, ts, sIdx);

        if (!cs) {
          await tx.courseSection.create({
            data: {
              organization_id: orgId,
              course_id: child.id,
              title: ts.title,
              type: ts.type,
              sort_order: ts.sort_order,
              videos: {
                create: (ts.videos || []).map((v: any) => ({
                  organization_id: orgId,
                  title: v.title,
                  s3_key: v.s3_key,
                  cloudfront_url: v.cloudfront_url,
                  duration_secs: v.duration_secs,
                  thumbnail_url: v.thumbnail_url,
                  transcript: v.transcript,
                  sort_order: v.sort_order,
                })),
              },
              documents: {
                create: (ts.documents || []).map((d: any) => ({
                  organization_id: orgId,
                  title: d.title,
                  s3_key: d.s3_key,
                  file_type: d.file_type,
                  file_size: d.file_size,
                  sort_order: d.sort_order,
                })),
              },
              rich_text_lessons: {
                create: (ts.rich_text_lessons || []).map((r: any) => ({
                  organization_id: orgId,
                  title: r.title,
                  content: r.content as any,
                  sort_order: r.sort_order,
                })),
              },
              quizzes: {
                create: (ts.quizzes || []).map((q: any) => ({
                  organization_id: orgId,
                  title: q.title,
                  pass_mark: q.pass_mark,
                  time_limit: q.time_limit,
                  sort_order: q.sort_order,
                  questions: {
                    create: (q.questions || []).map((qq: any) => ({
                      organization_id: orgId,
                      question: qq.question,
                      explanation: qq.explanation,
                      sort_order: qq.sort_order,
                      answers: {
                        create: (qq.answers || []).map((qa: any) => ({
                          organization_id: orgId,
                          text: qa.text,
                          is_correct: qa.is_correct,
                          sort_order: qa.sort_order,
                        })),
                      },
                    })),
                  },
                })),
              },
            },
          });
          continue;
        }

        usedSectionIds.add(cs.id);
        await tx.courseSection.update({
          where: { id: cs.id },
          data: { title: ts.title, type: ts.type, sort_order: ts.sort_order },
        });

        // Videos (update in-place to preserve LessonProgress.lesson_id)
        const usedVideoIds = new Set<string>();
        for (let i = 0; i < (ts.videos || []).length; i++) {
          const tv = ts.videos[i];
          const cv = this.matchSyncItem<any>(cs.videos || [], usedVideoIds, tv, i);
          if (cv) {
            usedVideoIds.add(cv.id);
            await tx.video.update({
              where: { id: cv.id },
              data: {
                title: tv.title,
                s3_key: tv.s3_key,
                cloudfront_url: tv.cloudfront_url ?? null,
                duration_secs: tv.duration_secs ?? null,
                thumbnail_url: tv.thumbnail_url ?? null,
                transcript: tv.transcript ?? null,
                sort_order: tv.sort_order,
              },
            });
          } else {
            await tx.video.create({
              data: {
                organization_id: orgId,
                section_id: cs.id,
                title: tv.title,
                s3_key: tv.s3_key,
                cloudfront_url: tv.cloudfront_url,
                duration_secs: tv.duration_secs,
                thumbnail_url: tv.thumbnail_url,
                transcript: tv.transcript,
                sort_order: tv.sort_order,
              },
            });
          }
        }
        const removedVideos = (cs.videos || []).filter((v: any) => !usedVideoIds.has(v.id)).map((v: any) => v.id);
        if (removedVideos.length > 0) {
          await tx.video.deleteMany({ where: { id: { in: removedVideos } } });
        }

        // Documents
        const usedDocIds = new Set<string>();
        for (let i = 0; i < (ts.documents || []).length; i++) {
          const td = ts.documents[i];
          const cd = this.matchSyncItem<any>(cs.documents || [], usedDocIds, td, i);
          if (cd) {
            usedDocIds.add(cd.id);
            await tx.document.update({
              where: { id: cd.id },
              data: {
                title: td.title,
                s3_key: td.s3_key,
                file_type: td.file_type,
                file_size: td.file_size ?? null,
                sort_order: td.sort_order,
              },
            });
          } else {
            await tx.document.create({
              data: {
                organization_id: orgId,
                section_id: cs.id,
                title: td.title,
                s3_key: td.s3_key,
                file_type: td.file_type,
                file_size: td.file_size,
                sort_order: td.sort_order,
              },
            });
          }
        }
        const removedDocs = (cs.documents || []).filter((d: any) => !usedDocIds.has(d.id)).map((d: any) => d.id);
        if (removedDocs.length > 0) {
          await tx.document.deleteMany({ where: { id: { in: removedDocs } } });
        }

        // Rich Text Lessons
        const usedRichIds = new Set<string>();
        for (let i = 0; i < (ts.rich_text_lessons || []).length; i++) {
          const tr = ts.rich_text_lessons[i];
          const cr = this.matchSyncItem<any>(cs.rich_text_lessons || [], usedRichIds, tr, i);
          if (cr) {
            usedRichIds.add(cr.id);
            await tx.richTextLesson.update({
              where: { id: cr.id },
              data: { title: tr.title, content: tr.content as any, sort_order: tr.sort_order },
            });
          } else {
            await tx.richTextLesson.create({
              data: {
                organization_id: orgId,
                section_id: cs.id,
                title: tr.title,
                content: tr.content as any,
                sort_order: tr.sort_order,
              },
            });
          }
        }
        const removedRich = (cs.rich_text_lessons || []).filter((r: any) => !usedRichIds.has(r.id)).map((r: any) => r.id);
        if (removedRich.length > 0) {
          await tx.richTextLesson.deleteMany({ where: { id: { in: removedRich } } });
        }

        // Quizzes (update quiz row in-place, refresh questions & answers)
        const usedQuizIds = new Set<string>();
        for (let i = 0; i < (ts.quizzes || []).length; i++) {
          const tq = ts.quizzes[i];
          const cq = this.matchSyncItem<any>(cs.quizzes || [], usedQuizIds, tq, i);
          if (cq) {
            usedQuizIds.add(cq.id);
            await tx.quiz.update({
              where: { id: cq.id },
              data: {
                title: tq.title,
                pass_mark: tq.pass_mark,
                time_limit: tq.time_limit ?? null,
                sort_order: tq.sort_order,
              },
            });
            await tx.quizQuestion.deleteMany({ where: { quiz_id: cq.id } });
            for (const qq of tq.questions || []) {
              await tx.quizQuestion.create({
                data: {
                  organization_id: orgId,
                  quiz_id: cq.id,
                  question: qq.question,
                  explanation: qq.explanation,
                  sort_order: qq.sort_order,
                  answers: {
                    create: (qq.answers || []).map((qa: any) => ({
                      organization_id: orgId,
                      text: qa.text,
                      is_correct: qa.is_correct,
                      sort_order: qa.sort_order,
                    })),
                  },
                },
              });
            }
          } else {
            await tx.quiz.create({
              data: {
                organization_id: orgId,
                section_id: cs.id,
                title: tq.title,
                pass_mark: tq.pass_mark,
                time_limit: tq.time_limit,
                sort_order: tq.sort_order,
                questions: {
                  create: (tq.questions || []).map((qq: any) => ({
                    organization_id: orgId,
                    question: qq.question,
                    explanation: qq.explanation,
                    sort_order: qq.sort_order,
                    answers: {
                      create: (qq.answers || []).map((qa: any) => ({
                        organization_id: orgId,
                        text: qa.text,
                        is_correct: qa.is_correct,
                        sort_order: qa.sort_order,
                      })),
                    },
                  })),
                },
              },
            });
          }
        }
        const removedQuizzes = (cs.quizzes || []).filter((q: any) => !usedQuizIds.has(q.id)).map((q: any) => q.id);
        if (removedQuizzes.length > 0) {
          await tx.quiz.deleteMany({ where: { id: { in: removedQuizzes } } });
        }
      }

      const removedSections = cSections.filter((s: any) => !usedSectionIds.has(s.id)).map((s: any) => s.id);
      if (removedSections.length > 0) {
        await tx.courseSection.deleteMany({ where: { id: { in: removedSections } } });
      }
    }, { timeout: 20000 });
  }

  async syncTemplateToOrgCourses(templateId: string): Promise<number> {
    const template = await this.findById(null, templateId);
    if (!template || !template.is_template || template.deleted_at) return 0;

    const children = await prisma.course.findMany({
      where: {
        parent_template_id: templateId,
        deleted_at: null,
        organization_id: { not: null },
      },
      select: { id: true, organization_id: true, parent_template_id: true },
    });

    let syncedCount = 0;
    for (const child of children) {
      if (await this.syncCourseFromParentTemplateIfStale(child)) syncedCount++;
    }
    return syncedCount;
  }

  private syncTimers = new Map<string, NodeJS.Timeout>();

  /**
   * Copies a template's changes to every organisation shortly after the last edit, so saving in the
   * course builder does not wait for it. A learner who opens the course first gets the changes then.
   */
  scheduleTemplateSync(templateId: string) {
    clearTimeout(this.syncTimers.get(templateId));
    this.syncTimers.set(
      templateId,
      setTimeout(() => {
        this.syncTimers.delete(templateId);
        this.syncTemplateToOrgCourses(templateId).catch((error) =>
          console.error(`Failed to copy changes of course ${templateId} to organisations`, error),
        );
      }, 1000),
    );
  }

  private syncing = new Map<string, Promise<boolean>>();

  /** Two updates of the same course at once would each add the new lessons, so the second waits. */
  async syncCourseFromParentTemplateIfStale(childCourse: any): Promise<boolean> {
    if (!childCourse?.parent_template_id || !childCourse?.organization_id) return false;
    const running = this.syncing.get(childCourse.id);
    if (running) {
      await running.catch(() => false);
      return this.syncCourseFromParentTemplateIfStale({ ...childCourse, sections: undefined }).then(() => true);
    }
    const work = this.syncFromParentTemplate(childCourse).finally(() => this.syncing.delete(childCourse.id));
    this.syncing.set(childCourse.id, work);
    return work;
  }

  private async syncFromParentTemplate(childCourse: any): Promise<boolean> {
    const template = await this.findById(null, childCourse.parent_template_id);
    if (!template || !template.is_template || template.deleted_at) return false;

    // Without its sections the course would look empty, and the sync would add a second copy of everything
    const child = childCourse.sections
      ? childCourse
      : await this.findById(childCourse.organization_id, childCourse.id);
    if (!child) return false;

    if (!this.isCourseOutOfSync(template, child)) return false;
    await this.syncSingleChildCourse(template, child);
    return true;
  }

  async syncStaleOrgCourses(organizationId: string): Promise<number> {
    if (!organizationId) return 0;

    const childMeta = await prisma.course.findMany({
      where: {
        organization_id: organizationId,
        deleted_at: null,
        is_template: false,
        status: { not: 'ARCHIVED' },
        parent_template_id: { not: null },
      },
      select: {
        id: true,
        parent_template_id: true,
        title: true,
        description: true,
        category: true,
        level: true,
        duration_minutes: true,
        thumbnail_url: true,
        pass_mark: true,
        certificate_enabled: true,
        certificate_title: true,
        cpd_hours: true,
        expiry_months: true,
        auto_issue: true,
        allow_retake: true,
        mandatory: true,
        resources: true,
        sort_order: true,
        updated_at: true,
      },
    });

    if (childMeta.length === 0) return 0;

    const templateIds = Array.from(
      new Set(childMeta.map((c) => c.parent_template_id).filter(Boolean) as string[]),
    );
    const templates = await prisma.course.findMany({
      where: {
        id: { in: templateIds },
        is_template: true,
        deleted_at: null,
      },
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        level: true,
        duration_minutes: true,
        thumbnail_url: true,
        pass_mark: true,
        certificate_enabled: true,
        certificate_title: true,
        cpd_hours: true,
        expiry_months: true,
        auto_issue: true,
        allow_retake: true,
        mandatory: true,
        resources: true,
        sort_order: true,
        updated_at: true,
      },
    });

    const templateById = new Map(templates.map((t) => [t.id, t]));
    const staleChildIds = childMeta
      .filter((child) => {
        const tpl = templateById.get(child.parent_template_id!);
        if (!tpl) return false;
        return (
          tpl.updated_at > child.updated_at ||
          tpl.title !== child.title ||
          tpl.description !== child.description ||
          tpl.category !== child.category ||
          tpl.level !== child.level ||
          tpl.duration_minutes !== child.duration_minutes ||
          tpl.thumbnail_url !== child.thumbnail_url ||
          tpl.pass_mark !== child.pass_mark ||
          tpl.certificate_enabled !== child.certificate_enabled ||
          tpl.certificate_title !== child.certificate_title ||
          tpl.cpd_hours !== child.cpd_hours ||
          tpl.expiry_months !== child.expiry_months ||
          tpl.auto_issue !== child.auto_issue ||
          tpl.allow_retake !== child.allow_retake ||
          tpl.mandatory !== child.mandatory ||
          tpl.sort_order !== child.sort_order ||
          JSON.stringify(tpl.resources ?? []) !== JSON.stringify(child.resources ?? [])
        );
      })
      .map((c) => c.id);

    if (staleChildIds.length === 0) return 0;

    let synced = 0;
    for (const childId of staleChildIds) {
      const fullChild = await this.findById(organizationId, childId);
      if (fullChild) {
        const didSync = await this.syncCourseFromParentTemplateIfStale(fullChild);
        if (didSync) synced++;
        // Already the same: note that it was checked, so the next page view does not check it all again
        else await prisma.course.update({ where: { id: childId }, data: { updated_at: new Date() } });
      }
    }
    return synced;
  }
}

export const coursesRepository = new CoursesRepository();
