const express = require('express');
const router = express.Router();
const { getAllCourses, getCourseById, createCourse, updateCourse } = require('../controllers/courseController');
const authenticate = require('../middleware/auth');
const checkRole = require('../middleware/roleCheck');

router.get('/', getAllCourses);
router.get('/:id', getCourseById);
router.post('/', authenticate, checkRole('instructor', 'admin'), createCourse);
router.put('/:id', authenticate, checkRole('instructor', 'admin'), updateCourse);

module.exports = router;