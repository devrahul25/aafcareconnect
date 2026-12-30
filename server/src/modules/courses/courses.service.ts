import { coursesRepository } from './courses.repository';
import { AppError } from '../../shared/errors/AppError';
import { prisma } from '../../config/database';

export class CoursesService {
  async getCourses(organizationId: string | null, query?: any) {
    return coursesRepository.findAll(organizationId, query);
  }

  async getCourseById(organizationId: string | null, id: string) {
    const course = await coursesRepository.findById(organizationId, id);
    if (!course) {
      throw new AppError('Course not found', 404, 'NOT_FOUND');
    }
    return course;
  }

  async createCourse(organizationId: string | null, data: any, userId?: string) {
    return coursesRepository.create(organizationId, data, userId);
  }

  async updateCourse(organizationId: string | null, id: string, data: any, userId?: string) {
    // Ensure course exists
    await this.getCourseById(organizationId, id);
    const updated = await coursesRepository.update(organizationId, id, data, userId);
    await this.syncIfTemplate(organizationId, id);
    return updated;
  }

  async deleteCourse(organizationId: string | null, id: string) {
    // Ensure course exists
    await this.getCourseById(organizationId, id);
    if (organizationId === null) {
      const people = await prisma.courseEnrolment.count({ where: { course: { parent_template_id: id } } });
      if (people > 0) {
        throw new AppError(
          `This course has training records for ${people} ${people === 1 ? 'person' : 'people'}, and deleting it would delete them too. Archive it instead.`,
          409,
          'COURSE_HAS_RECORDS',
        );
      }
    }
    // Note: Due to cascading deletes configured in Prisma, deleting a course
    // will delete all sections, videos, docs, quizzes etc automatically.
    return coursesRepository.delete(organizationId, id);
  }

  async duplicateCourse(organizationId: string | null, id: string, userId?: string) {
    await this.getCourseById(organizationId, id);
    return coursesRepository.duplicate(organizationId, id, userId);
  }

  // --- Section & Content Management ---

  async addSection(organizationId: string | null, courseId: string, data: any) {
    await this.getCourseById(organizationId, courseId);
    const created = await coursesRepository.createSection(organizationId, courseId, data);
    await this.syncIfTemplate(organizationId, courseId);
    return created;
  }

  async updateSection(organizationId: string | null, courseId: string, sectionId: string, data: any) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const updated = await coursesRepository.updateSection(organizationId, sectionId, data);
    await this.syncIfTemplate(organizationId, courseId);
    return updated;
  }

  async deleteSection(organizationId: string | null, courseId: string, sectionId: string) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const deleted = await coursesRepository.deleteSection(organizationId, sectionId);
    await this.syncIfTemplate(organizationId, courseId);
    return deleted;
  }

  async reorderSections(organizationId: string | null, courseId: string, sectionOrders: { id: string; sort_order: number }[]) {
    await this.getCourseById(organizationId, courseId);
    const reordered = await coursesRepository.reorderSections(organizationId, courseId, sectionOrders);
    await this.syncIfTemplate(organizationId, courseId);
    return reordered;
  }

  async reorderLessons(
    organizationId: string | null,
    courseId: string,
    sectionId: string,
    lessonOrders: { id: string; type: string; sort_order: number }[],
  ) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const reordered = await coursesRepository.reorderLessons(organizationId, sectionId, lessonOrders);
    await this.syncIfTemplate(organizationId, courseId);
    return reordered;
  }

  // Videos
  async addVideoToSection(organizationId: string | null, courseId: string, sectionId: string, data: any) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const created = await coursesRepository.createVideo(organizationId, sectionId, data);
    await this.syncIfTemplate(organizationId, courseId);
    return created;
  }

  async updateVideo(organizationId: string | null, courseId: string, sectionId: string, videoId: string, data: any) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const updated = await coursesRepository.updateVideo(organizationId, videoId, data);
    await this.syncIfTemplate(organizationId, courseId);
    return updated;
  }

  async deleteVideo(organizationId: string | null, courseId: string, sectionId: string, videoId: string) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const deleted = await coursesRepository.deleteVideo(organizationId, videoId);
    await this.syncIfTemplate(organizationId, courseId);
    return deleted;
  }

  // Documents
  async addDocumentToSection(organizationId: string | null, courseId: string, sectionId: string, data: any) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const created = await coursesRepository.createDocument(organizationId, sectionId, data);
    await this.syncIfTemplate(organizationId, courseId);
    return created;
  }

  async updateDocument(organizationId: string | null, courseId: string, sectionId: string, documentId: string, data: any) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const updated = await coursesRepository.updateDocument(organizationId, documentId, data);
    await this.syncIfTemplate(organizationId, courseId);
    return updated;
  }

  async deleteDocument(organizationId: string | null, courseId: string, sectionId: string, documentId: string) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const deleted = await coursesRepository.deleteDocument(organizationId, documentId);
    await this.syncIfTemplate(organizationId, courseId);
    return deleted;
  }

  // Rich Text
  async addRichTextToSection(organizationId: string | null, courseId: string, sectionId: string, data: any) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const created = await coursesRepository.createRichText(organizationId, sectionId, data);
    await this.syncIfTemplate(organizationId, courseId);
    return created;
  }

  async updateRichText(organizationId: string | null, courseId: string, sectionId: string, richTextId: string, data: any) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const updated = await coursesRepository.updateRichText(organizationId, richTextId, data);
    await this.syncIfTemplate(organizationId, courseId);
    return updated;
  }

  async deleteRichText(organizationId: string | null, courseId: string, sectionId: string, richTextId: string) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const deleted = await coursesRepository.deleteRichText(organizationId, richTextId);
    await this.syncIfTemplate(organizationId, courseId);
    return deleted;
  }

  // Quizzes
  async addQuizToSection(organizationId: string | null, courseId: string, sectionId: string, data: any) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const created = await coursesRepository.createQuiz(organizationId, sectionId, data);
    await this.syncIfTemplate(organizationId, courseId);
    return created;
  }

  async updateQuiz(organizationId: string | null, courseId: string, sectionId: string, quizId: string, data: any) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const updated = await coursesRepository.updateQuiz(organizationId, quizId, data);
    await this.syncIfTemplate(organizationId, courseId);
    return updated;
  }

  async deleteQuiz(organizationId: string | null, courseId: string, sectionId: string, quizId: string) {
    await this.verifySectionExists(organizationId, courseId, sectionId);
    const deleted = await coursesRepository.deleteQuiz(organizationId, quizId);
    await this.syncIfTemplate(organizationId, courseId);
    return deleted;
  }

  async getQuizById(organizationId: string | null, quizId: string) {
    const quiz = await coursesRepository.findQuizById(organizationId, quizId);
    if (!quiz) {
      throw new AppError('Quiz not found', 404, 'NOT_FOUND');
    }
    return quiz;
  }

  // Quiz Questions
  async addQuizQuestion(organizationId: string | null, quizId: string, data: any) {
    const quiz = await this.getQuizById(organizationId, quizId);
    const created = await coursesRepository.createQuizQuestion(organizationId, quizId, data);
    await this.syncIfTemplate(organizationId, (quiz as any).section?.course_id);
    return created;
  }

  async updateQuizQuestion(organizationId: string | null, quizId: string, questionId: string, data: any) {
    const quiz = await this.getQuizById(organizationId, quizId);
    const updated = await coursesRepository.updateQuizQuestion(organizationId, questionId, data);
    await this.syncIfTemplate(organizationId, (quiz as any).section?.course_id);
    return updated;
  }

  async deleteQuizQuestion(organizationId: string | null, quizId: string, questionId: string) {
    const quiz = await this.getQuizById(organizationId, quizId);
    const deleted = await coursesRepository.deleteQuizQuestion(organizationId, questionId);
    await this.syncIfTemplate(organizationId, (quiz as any).section?.course_id);
    return deleted;
  }

  // Quiz Answers
  async addQuizAnswer(organizationId: string | null, quizId: string, questionId: string, data: any) {
    const quiz = await this.getQuizById(organizationId, quizId);
    const created = await coursesRepository.createQuizAnswer(organizationId, questionId, data);
    await this.syncIfTemplate(organizationId, (quiz as any).section?.course_id);
    return created;
  }

  async updateQuizAnswer(organizationId: string | null, quizId: string, questionId: string, answerId: string, data: any) {
    const quiz = await this.getQuizById(organizationId, quizId);
    const updated = await coursesRepository.updateQuizAnswer(organizationId, answerId, data);
    await this.syncIfTemplate(organizationId, (quiz as any).section?.course_id);
    return updated;
  }

  async deleteQuizAnswer(organizationId: string | null, quizId: string, questionId: string, answerId: string) {
    const quiz = await this.getQuizById(organizationId, quizId);
    const deleted = await coursesRepository.deleteQuizAnswer(organizationId, answerId);
    await this.syncIfTemplate(organizationId, (quiz as any).section?.course_id);
    return deleted;
  }

  private async syncIfTemplate(organizationId: string | null, courseId?: string) {
    if (organizationId !== null || !courseId) return;
    coursesRepository.scheduleTemplateSync(courseId);
  }

  private async verifySectionExists(organizationId: string | null, courseId: string, sectionId: string) {
    const count = await prisma.courseSection.count({
      where: {
        id: sectionId,
        course_id: courseId,
        course: { organization_id: organizationId }
      }
    });

    if (count === 0) {
      throw new AppError('Section not found in this course', 404, 'NOT_FOUND');
    }
  }

  // ─── Category Management ────────────────────────────────────────────────────

  /** Default categories shown when no courses exist yet */
  private readonly DEFAULT_CATEGORIES = [
    'Safeguarding',
    'Therapeutic Parenting',
    'Attachment',
    'Health & Safety',
    'Legislation',
    'Equality & Diversity',
    'Child Development',
    'First Aid',
    'General',
  ];

  async getCategories(organizationId: string | null): Promise<string[]> {
    const dbCategories = await coursesRepository.findDistinctCategories(organizationId);
    if (dbCategories.length === 0) {
      return this.DEFAULT_CATEGORIES;
    }
    // Merge: DB values first, then any defaults not already present
    const merged = Array.from(new Set([...dbCategories, ...this.DEFAULT_CATEGORIES]));
    return merged.sort();
  }

  async renameCategory(organizationId: string | null, oldName: string, newName: string) {
    if (!oldName || !newName) {
      throw new AppError('Old name and new name are required', 400, 'VALIDATION_ERROR');
    }
    if (oldName === newName) {
      throw new AppError('New name must differ from old name', 400, 'VALIDATION_ERROR');
    }
    const count = await coursesRepository.renameCategory(organizationId, oldName, newName);
    return { renamed: count, old_name: oldName, new_name: newName };
  }

  async deleteCategory(organizationId: string | null, categoryName: string) {
    const courseCount = await coursesRepository.getCourseCountByCategory(organizationId, categoryName);
    if (courseCount > 0) {
      throw new AppError(
        `Cannot delete "${categoryName}" — ${courseCount} course${courseCount > 1 ? 's are' : ' is'} still assigned to it. Reassign them first.`,
        409,
        'CATEGORY_IN_USE'
      );
    }
    // Category has no courses — it only existed in the pre-seeded list; nothing to delete from DB
    return { deleted: categoryName };
  }
}

export const coursesService = new CoursesService();
