const { readJsonFile, writeJsonFile } = require('../utils/database');
const { formatCurrency } = require('../utils/helpers');

const getAllUsers = async (req, res) => {
    try {
        const users = await readJsonFile('users.json');
        const courses = await readJsonFile('courses.json');
    
        const usersWithDetails = users.map(user => {
            const userData = { ...user };
            
            // Remove password from response
            delete userData.password;
            
            if (user.role === 'instructor') {
                // Count courses created by this instructor
                const instructorCourses = courses.filter(course => course.instructor === user.id);
                userData.createdCourses = instructorCourses;
                userData.courseCount = instructorCourses.length;
            }
            
            return userData;
        });

        // FIX: Changed from usersWithoutPasswords to usersWithDetails
        res.json({
            success: true,
            count: usersWithDetails.length,  // FIXED LINE
            users: usersWithDetails          // FIXED LINE
        });
    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// ... REST OF YOUR CODE REMAINS THE SAME ...

const getAllCourses = async (req, res) => {
    try {
        const courses = await readJsonFile('courses.json');
        const users = await readJsonFile('users.json');
        
        // Populate instructor details
        const coursesWithInstructor = courses.map(course => {
            const instructor = users.find(u => u.id === course.instructor);
            return {
                ...course,
                instructorDetails: instructor ? {
                    name: instructor.name,
                    email: instructor.email
                } : null
            };
        });

        res.json({
            success: true,
            count: coursesWithInstructor.length,
            courses: coursesWithInstructor
        });
    } catch (error) {
        console.error('Get courses error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const getAllTransactions = async (req, res) => {
    try {
        const transactions = await readJsonFile('transactions.json');
        const users = await readJsonFile('users.json');
        const courses = await readJsonFile('courses.json');
        
        // Populate user and course details
        const transactionsWithDetails = transactions.map(transaction => {
            const fromUser = users.find(u => u.id === transaction.fromUser);
            const toUser = users.find(u => u.id === transaction.toUser);
            const course = courses.find(c => c.id === transaction.courseId);
            
            return {
                ...transaction,
                fromUserDetails: fromUser ? {
                    name: fromUser.name,
                    email: fromUser.email
                } : null,
                toUserDetails: toUser ? {
                    name: toUser.name,
                    email: toUser.email
                } : null,
                courseDetails: course ? {
                    title: course.title
                } : null
            };
        });

        res.json({
            success: true,
            count: transactionsWithDetails.length,
            transactions: transactionsWithDetails
        });
    } catch (error) {
        console.error('Get transactions error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const getPendingPayments = async (req, res) => {
    try {
        const transactions = await readJsonFile('transactions.json');
        const users = await readJsonFile('users.json');
        
        // Get pending instructor payments
        const pendingTransactions = transactions.filter(t => 
            t.type === 'instructor_payment' && 
            t.status === 'pending'
        );

        // Group by instructor
        const paymentsByInstructor = {};
        pendingTransactions.forEach(transaction => {
            if (!paymentsByInstructor[transaction.toUser]) {
                paymentsByInstructor[transaction.toUser] = {
                    totalAmount: 0,
                    transactions: []
                };
            }
            paymentsByInstructor[transaction.toUser].totalAmount += transaction.amount;
            paymentsByInstructor[transaction.toUser].transactions.push(transaction);
        });

        // Add instructor details
        const result = [];
        for (const [instructorId, data] of Object.entries(paymentsByInstructor)) {
            const instructor = users.find(u => u.id === instructorId);
            if (instructor) {
                result.push({
                    instructor: {
                        id: instructor.id,
                        name: instructor.name,
                        email: instructor.email
                    },
                    totalAmount: formatCurrency(data.totalAmount),
                    rawAmount: data.totalAmount,
                    transactionCount: data.transactions.length
                });
            }
        }

        res.json({
            success: true,
            count: result.length,
            pendingPayments: result
        });
    } catch (error) {
        console.error('Get pending payments error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const processPayment = async (req, res) => {
    try {
        const { instructorId } = req.params;
        
        let transactions = await readJsonFile('transactions.json');
        let users = await readJsonFile('users.json');
        
        // Find pending transactions for this instructor
        const pendingTransactions = transactions.filter(t => 
            t.toUser === instructorId && 
            t.type === 'instructor_payment' && 
            t.status === 'pending'
        );

        if (pendingTransactions.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'No pending payments found for this instructor'
            });
        }

        const totalAmount = pendingTransactions.reduce((sum, t) => sum + t.amount, 0);

        // Update transaction statuses
        const updatedTransactions = transactions.map(transaction => {
            if (pendingTransactions.find(t => t.id === transaction.id)) {
                return { ...transaction, status: 'completed' };
            }
            return transaction;
        });

        // Update instructor balance
        const instructorIndex = users.findIndex(u => u.id === instructorId);
        if (instructorIndex !== -1) {
            users[instructorIndex].bankDetails.balance += totalAmount;
        }

        // Save updated data
        await writeJsonFile('transactions.json', updatedTransactions);
        await writeJsonFile('users.json', users);

        res.json({
            success: true,
            message: `Payment of ${formatCurrency(totalAmount)} processed successfully`,
            amount: totalAmount,
            transactionCount: pendingTransactions.length
        });
    } catch (error) {
        console.error('Process payment error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const createUser = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        
        let users = await readJsonFile('users.json');
        
        // Check if user exists
        const existingUser = users.find(u => u.email === email);
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'User already exists'
            });
        }

        // Create new user (in real app, hash the password)
        const newUser = {
            id: Date.now().toString(),
            name,
            email,
            password, // Note: In production, hash this password
            role: role || 'learner',
            bankDetails: {
                accountNumber: '',
                secretKey: '',
                balance: 10000
            },
            enrolledCourses: [],
            createdAt: new Date().toISOString()
        };

        users.push(newUser);
        await writeJsonFile('users.json', users);

        // Remove password from response
        const { password: _, ...userWithoutPassword } = newUser;

        res.status(201).json({
            success: true,
            message: 'User created successfully',
            user: userWithoutPassword
        });
    } catch (error) {
        console.error('Create user error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

module.exports = {
    getAllUsers,
    getAllCourses,
    getAllTransactions,
    getPendingPayments,
    processPayment,
    createUser
};