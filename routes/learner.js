const express = require('express');
const router = express.Router();
const { updateBankDetails, getMyCourses, getCertificates, submitQuiz } = require('../controllers/learnerController');
const authenticate = require('../middleware/auth');
const checkRole = require('../middleware/roleCheck');

router.use(authenticate, checkRole('learner'));

router.put('/bank-details', updateBankDetails);
router.get('/my-courses', getMyCourses);
router.get('/certificates', getCertificates);
router.post('/courses/:courseId/quiz', submitQuiz);

module.exports = router;