import { Router } from 'express';
import * as controller from './courses.controller';
import * as validator from './courses.validator';
import { validate } from '../../middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import { requirePermission, requireSuperAdmin } from '../auth/authorization.middleware';
import { tenantContext } from '../../middleware/tenantContext';

const router = Router();

// Courses are written by super admins and given to organisations (see course-access.service.ts).
// Organisations read them and assign them to people, but cannot create, change or republish them.

// Apply common middlewares to all course routes
router.use(requireAuth, tenantContext);

// --- Category Routes (MUST be before /:id to avoid collision) ---
router.get('/categories', requirePermission('courses', 'read'), controller.listCategories);
router.patch('/categories/rename', requireSuperAdmin, validate(validator.renameCategorySchema), controller.renameCategoryHandler);
router.delete('/categories/:name', requireSuperAdmin, controller.deleteCategoryHandler);

// --- Course Routes ---
router.get('/', requirePermission('courses', 'read'), controller.listCourses);
router.get('/:id', requirePermission('courses', 'read'), controller.getCourse);
router.post('/', requireSuperAdmin, validate(validator.createCourseSchema), controller.createCourse);
router.patch('/:id', requireSuperAdmin, validate(validator.updateCourseSchema), controller.updateCourse);
router.put('/:id', requireSuperAdmin, validate(validator.updateCourseSchema), controller.updateCourse);
router.delete('/:id', requireSuperAdmin, controller.deleteCourse);

// --- Section Routes ---
router.post('/:courseId/sections', requireSuperAdmin, validate(validator.createSectionSchema), controller.addSection);
router.patch('/:courseId/sections/:sectionId', requireSuperAdmin, validate(validator.updateSectionSchema), controller.updateSection);
router.put('/:courseId/sections/:sectionId', requireSuperAdmin, validate(validator.updateSectionSchema), controller.updateSection);
router.delete('/:courseId/sections/:sectionId', requireSuperAdmin, controller.deleteSection);
router.post('/:courseId/sections/reorder', requireSuperAdmin, validate(validator.reorderSectionsSchema), controller.reorderSections);

// --- Video Routes ---
router.post('/:courseId/sections/:sectionId/videos', requireSuperAdmin, validate(validator.createVideoSchema), controller.addVideo);
router.patch('/:courseId/sections/:sectionId/videos/:videoId', requireSuperAdmin, validate(validator.updateVideoSchema), controller.updateVideo);
router.put('/:courseId/sections/:sectionId/videos/:videoId', requireSuperAdmin, validate(validator.updateVideoSchema), controller.updateVideo);
router.delete('/:courseId/sections/:sectionId/videos/:videoId', requireSuperAdmin, controller.deleteVideo);

// --- Document Routes ---
router.post('/:courseId/sections/:sectionId/documents', requireSuperAdmin, validate(validator.createDocumentSchema), controller.addDocument);
router.patch('/:courseId/sections/:sectionId/documents/:documentId', requireSuperAdmin, validate(validator.updateDocumentSchema), controller.updateDocument);
router.put('/:courseId/sections/:sectionId/documents/:documentId', requireSuperAdmin, validate(validator.updateDocumentSchema), controller.updateDocument);
router.delete('/:courseId/sections/:sectionId/documents/:documentId', requireSuperAdmin, controller.deleteDocument);

// --- Rich Text Routes ---
router.post('/:courseId/sections/:sectionId/rich-text', requireSuperAdmin, validate(validator.createRichTextSchema), controller.addRichText);
router.patch('/:courseId/sections/:sectionId/rich-text/:richTextId', requireSuperAdmin, validate(validator.updateRichTextSchema), controller.updateRichText);
router.put('/:courseId/sections/:sectionId/rich-text/:richTextId', requireSuperAdmin, validate(validator.updateRichTextSchema), controller.updateRichText);
router.delete('/:courseId/sections/:sectionId/rich-text/:richTextId', requireSuperAdmin, controller.deleteRichText);

// --- Quiz Routes ---
router.post('/:courseId/sections/:sectionId/quizzes', requireSuperAdmin, validate(validator.createQuizSchema), controller.addQuiz);
router.get('/quizzes/:quizId', requireSuperAdmin, controller.getQuiz);
router.patch('/:courseId/sections/:sectionId/quizzes/:quizId', requireSuperAdmin, validate(validator.updateQuizSchema), controller.updateQuiz);
router.put('/:courseId/sections/:sectionId/quizzes/:quizId', requireSuperAdmin, validate(validator.updateQuizSchema), controller.updateQuiz);
router.delete('/:courseId/sections/:sectionId/quizzes/:quizId', requireSuperAdmin, controller.deleteQuiz);

// --- Quiz Question Routes ---
router.post('/quizzes/:quizId/questions', requireSuperAdmin, validate(validator.createQuizQuestionSchema), controller.addQuizQuestion);
router.patch('/quizzes/:quizId/questions/:questionId', requireSuperAdmin, validate(validator.updateQuizQuestionSchema), controller.updateQuizQuestion);
router.put('/quizzes/:quizId/questions/:questionId', requireSuperAdmin, validate(validator.updateQuizQuestionSchema), controller.updateQuizQuestion);
router.delete('/quizzes/:quizId/questions/:questionId', requireSuperAdmin, controller.deleteQuizQuestion);

// --- Quiz Answer Routes ---
router.post('/quizzes/:quizId/questions/:questionId/answers', requireSuperAdmin, validate(validator.createQuizAnswerSchema), controller.addQuizAnswer);
router.patch('/quizzes/:quizId/questions/:questionId/answers/:answerId', requireSuperAdmin, validate(validator.updateQuizAnswerSchema), controller.updateQuizAnswer);
router.put('/quizzes/:quizId/questions/:questionId/answers/:answerId', requireSuperAdmin, validate(validator.updateQuizAnswerSchema), controller.updateQuizAnswer);
router.delete('/quizzes/:quizId/questions/:questionId/answers/:answerId', requireSuperAdmin, controller.deleteQuizAnswer);

export const coursesRoutes = router;
