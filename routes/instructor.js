const express = require('express');
const router = express.Router();
const instructorController = require('../controllers/instructorController');
const auth = require('../middleware/auth');

// Apply auth middleware to all routes
router.use(auth);

// POST /api/instructor/courses - Create new course (ADD THIS LINE)
router.post('/courses', instructorController.createCourse);

// GET /api/instructor/courses - Get instructor's courses
router.get('/courses', instructorController.getMyCourses);

// GET /api/instructor/earnings - Get instructor earnings
router.get('/earnings', instructorController.getEarnings);

// POST /api/instructor/courses/:courseId/chapters - Add chapter
router.post('/courses/:courseId/chapters', instructorController.addChapter);

// PUT /api/instructor/chapters/:chapterId - Update chapter
router.put('/chapters/:chapterId', instructorController.updateChapter);

// DELETE /api/instructor/chapters/:chapterId - Delete chapter
router.delete('/chapters/:chapterId', instructorController.deleteChapter);

// POST /api/instructor/courses/:courseId/quizzes - Add quiz
router.post('/courses/:courseId/quizzes', instructorController.addQuiz);

// PUT /api/instructor/quizzes/:quizId - Update quiz
router.put('/quizzes/:quizId', instructorController.updateQuiz);

// DELETE /api/instructor/quizzes/:quizId - Delete quiz
router.delete('/quizzes/:quizId', instructorController.deleteQuiz);

// PUT /api/instructor/courses/:courseId - Update course
router.put('/courses/:courseId', instructorController.updateCourse);

// DELETE /api/instructor/courses/:courseId - Delete course
router.delete('/courses/:courseId', instructorController.deleteCourse);

module.exports = router;