const { readJsonFile, writeJsonFile } = require('../utils/database');
const { generateId, generateTransactionId, calculateInstructorPayment } = require('../utils/helpers');

const processPayment = async (req, res) => {
    try {
        const { userId, courseId, secretKey } = req.body;

        // Get user and course
        let users = await readJsonFile('users.json');
        let courses = await readJsonFile('courses.json');
        let transactions = await readJsonFile('transactions.json');

        const userIndex = users.findIndex(u => u.id === userId);
        const courseIndex = courses.findIndex(c => c.id === courseId);

        if (userIndex === -1 || courseIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'User or course not found'
            });
        }

        const user = users[userIndex];
        const course = courses[courseIndex];

        // Verify secret key
        if (user.bankDetails.secretKey !== secretKey) {
            return res.status(401).json({
                success: false,
                message: 'Invalid secret key'
            });
        }

        // Check if already enrolled
        if (user.enrolledCourses.some(ec => ec.courseId === courseId)) {
            return res.status(400).json({
                success: false,
                message: 'Already enrolled in this course'
            });
        }

        // Check balance
        if (user.bankDetails.balance < course.price) {
            return res.status(400).json({
                success: false,
                message: 'Insufficient balance'
            });
        }

        // Get admin user
        const adminIndex = users.findIndex(u => u.role === 'admin');
        if (adminIndex === -1) {
            return res.status(500).json({
                success: false,
                message: 'Admin account not found'
            });
        }

        // Deduct from learner
        users[userIndex].bankDetails.balance -= course.price;

        // Add to admin (10% commission)
        users[adminIndex].bankDetails.balance += (course.price * 0.1);

        // Create transaction record for learner -> LMS
        const learnerTransaction = {
            id: generateId(),
            fromUser: userId,
            toUser: users[adminIndex].id,
            amount: course.price,
            courseId,
            type: 'course_purchase',
            status: 'completed',
            transactionId: generateTransactionId(),
            createdAt: new Date().toISOString()
        };

        transactions.push(learnerTransaction);

        // Create pending transaction for LMS -> Instructor (90%)
        const instructorAmount = calculateInstructorPayment(course.price);
        const instructorTransaction = {
            id: generateId(),
            fromUser: users[adminIndex].id,
            toUser: course.instructor,
            amount: instructorAmount,
            courseId,
            type: 'instructor_payment',
            status: 'pending',
            transactionId: generateTransactionId(),
            createdAt: new Date().toISOString()
        };

        transactions.push(instructorTransaction);

        // Enroll learner in course
        users[userIndex].enrolledCourses.push({
            courseId,
            progress: 0,
            completed: false,
            enrolledAt: new Date().toISOString()
        });

        // Update course student count
        courses[courseIndex].totalStudents += 1;

        // Save all changes
        await writeJsonFile('users.json', users);
        await writeJsonFile('courses.json', courses);
        await writeJsonFile('transactions.json', transactions);

        res.json({
            success: true,
            message: 'Payment successful! You are now enrolled in the course.',
            transactionId: learnerTransaction.transactionId,
            balance: users[userIndex].bankDetails.balance
        });
    } catch (error) {
        console.error('Process payment error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const getBalance = async (req, res) => {
    try {
        const { userId } = req.params;
        
        const users = await readJsonFile('users.json');
        const user = users.find(u => u.id === userId);
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json({
            success: true,
            balance: user.bankDetails.balance,
            accountNumber: user.bankDetails.accountNumber,
            name: user.name,
            email: user.email
        });
    } catch (error) {
        console.error('Get balance error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const verifyTransaction = async (req, res) => {
    try {
        const { transactionId, secretKey } = req.body;
        
        const transactions = await readJsonFile('transactions.json');
        let users = await readJsonFile('users.json');
        
        const transaction = transactions.find(t => t.transactionId === transactionId);
        
        if (!transaction) {
            return res.status(404).json({
                success: false,
                message: 'Transaction not found'
            });
        }

        // For instructor payment verification
        if (transaction.type === 'instructor_payment') {
            const instructorIndex = users.findIndex(u => u.id === transaction.toUser);
            
            if (instructorIndex === -1) {
                return res.status(404).json({
                    success: false,
                    message: 'Instructor not found'
                });
            }

            // Verify instructor's secret key
            if (users[instructorIndex].bankDetails.secretKey !== secretKey) {
                return res.status(401).json({
                    success: false,
                    message: 'Invalid secret key'
                });
            }

            // Update transaction status
            const transactionIndex = transactions.findIndex(t => t.id === transaction.id);
            transactions[transactionIndex].status = 'completed';

            // Update instructor balance
            users[instructorIndex].bankDetails.balance += transaction.amount;

            // Save changes
            await writeJsonFile('transactions.json', transactions);
            await writeJsonFile('users.json', users);

            res.json({
                success: true,
                message: 'Transaction verified and completed',
                amount: transaction.amount
            });
        } else {
            res.status(400).json({
                success: false,
                message: 'Invalid transaction type for verification'
            });
        }
    } catch (error) {
        console.error('Verify transaction error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const checkBalanceByCredentials = async (req, res) => {
    try {
        const { accountNumber, securityNumber } = req.body;
        
        if (!accountNumber || !securityNumber) {
            return res.status(400).json({
                success: false,
                message: 'Account number and security number are required'
            });
        }
        
        const users = await readJsonFile('users.json');
        const user = users.find(u => 
            u.bankDetails?.accountNumber === accountNumber && 
            (u.bankDetails?.securityNumber === securityNumber || u.bankDetails?.secretKey === securityNumber)
        );
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Invalid account number or security number'
            });
        }

        res.json({
            success: true,
            balance: user.bankDetails.balance,
            accountNumber: user.bankDetails.accountNumber,
            name: user.name
        });
    } catch (error) {
        console.error('Check balance by credentials error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

module.exports = {
    processPayment,
    getBalance,
    verifyTransaction,
    checkBalanceByCredentials
};