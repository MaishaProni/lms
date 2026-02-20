const express = require('express');
const router = express.Router();
const { getAllUsers, getAllCourses, getAllTransactions, getPendingPayments, processPayment, createUser } = require('../controllers/adminController');
const authenticate = require('../middleware/auth');
const checkRole = require('../middleware/roleCheck');

router.use(authenticate, checkRole('admin'));

router.get('/users', getAllUsers);
router.get('/courses', getAllCourses);
router.get('/transactions', getAllTransactions);
router.get('/pending-payments', getPendingPayments);
router.post('/process-payment/:instructorId', processPayment);
router.post('/users', createUser);

module.exports = router;