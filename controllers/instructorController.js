const { readJsonFile, writeJsonFile } = require('../utils/database');
const { formatCurrency, calculateInstructorPayment } = require('../utils/helpers');

// Create new course
const createCourse = async (req, res) => {
    try {
        const { title, description, category, price, thumbnail, objectives } = req.body;
        const instructorId = req.user.userId;
        
        console.log('Creating course for instructor:', instructorId);
        console.log('Course data:', { title, description, category, price });
        
        let courses = await readJsonFile('courses.json') || [];
        
        // Ensure courses is an array
        if (!Array.isArray(courses)) {
            courses = [];
        }
        
        // Check if course with same title already exists for this instructor
        const existingCourse = courses.find(course => 
            course.title === title && course.instructor === instructorId
        );
        
        if (existingCourse) {
            return res.status(400).json({
                success: false,
                message: 'You already have a course with this title'
            });
        }
        
        // Create new course
        const newCourse = {
            id: `course_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            title,
            description,
            instructor: instructorId,
            category,
            price: parseFloat(price) || 0,
            thumbnail: thumbnail || '',
            chapters: [],
            quizzes: [],
            objectives: objectives || [],
            totalStudents: 0,
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        // Add course to array
        courses.push(newCourse);
        
        // Save to file
        await writeJsonFile('courses.json', courses);
        
        console.log('Course created successfully:', newCourse.id);
        
        res.json({
            success: true,
            message: 'Course created successfully',
            course: newCourse
        });
    } catch (error) {
        console.error('Create course error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// Get instructor's own courses
const getMyCourses = async (req, res) => {
    try {
        const instructorId = req.user.userId;
        let courses = await readJsonFile('courses.json');
        
        // Ensure courses is an array
        if (!Array.isArray(courses)) {
            courses = [];
        }
        
        // Filter courses by instructor
        const myCourses = courses.filter(course => course.instructor === instructorId);
        
        res.json({
            success: true,
            courses: myCourses
        });
    } catch (error) {
        console.error('Get my courses error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// Get instructor earnings - FIXED VERSION
// Get instructor earnings - UPDATED VERSION with pending/paid separation
const getEarnings = async (req, res) => {
    try {
        const instructorId = req.user.userId;
        
        console.log('Getting earnings for instructor:', instructorId);
        
        // Read files with safe fallback
        let courses = await readJsonFile('courses.json') || [];
        let transactions = await readJsonFile('transactions.json') || [];
        
        // Ensure arrays
        if (!Array.isArray(courses)) courses = [];
        if (!Array.isArray(transactions)) transactions = [];
        
        console.log(`Data loaded: ${courses.length} courses, ${transactions.length} transactions`);
        
        // Get instructor's courses
        const instructorCourses = courses.filter(course => {
            console.log(`Checking course ${course.id}: instructor=${course.instructor}`);
            return course.instructor === instructorId;
        });
        
        console.log(`Found ${instructorCourses.length} courses for instructor ${instructorId}`);
        
        if (instructorCourses.length === 0) {
            return res.json({
                success: true,
                earnings: {
                    total: 0,
                    pending: 0,      // ADDED
                    paid: 0,         // ADDED
                    gross: 0,
                    platformFee: 0,
                    feePercentage: 20,
                    monthly: [],
                    byCourse: [],
                    studentCount: 0,
                    courseCount: 0,
                    instructorId: instructorId
                }
            });
        }
        
        // Calculate earnings from transactions - SEPARATE PENDING VS PAID
        let totalEarnings = 0;
        let pendingEarnings = 0;    // NEW
        let paidEarnings = 0;       // NEW
        let monthlyEarnings = {};
        let courseEarnings = [];
        let studentCount = 0;
        
        instructorCourses.forEach(course => {
            // Find ALL instructor payments for this course
            const coursePayments = transactions.filter(t => 
                t.courseId === course.id && 
                t.toUser === instructorId &&
                t.type === 'instructor_payment'
            );
            
            console.log(`Course ${course.id}: ${coursePayments.length} payments found`);
            
            // SEPARATE PENDING VS PAID
            coursePayments.forEach(payment => {
                const amount = payment.amount || 0;
                totalEarnings += amount;
                
                // Check if payment has status field
                if (payment.status === 'completed' || payment.status === 'paid') {
                    paidEarnings += amount;
                } else {
                    // Default to pending if no status or status is 'pending'
                    pendingEarnings += amount;
                }
            });
            
            // Count unique students who purchased this course
            const purchaseTransactions = transactions.filter(t =>
                t.courseId === course.id &&
                t.type === 'course_purchase'
            );
            const uniqueStudents = new Set(purchaseTransactions.map(t => t.fromUser));
            
            courseEarnings.push({
                courseId: course.id,
                courseTitle: course.title || 'Untitled Course',
                enrollments: purchaseTransactions.length,
                students: uniqueStudents.size,
                revenue: coursePayments.reduce((sum, p) => sum + (p.amount || 0), 0),
                coursePrice: course.price || 0
            });
            
            // Calculate monthly earnings
            coursePayments.forEach(payment => {
                try {
                    const date = new Date(payment.createdAt || new Date());
                    const monthYear = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                    
                    if (!monthlyEarnings[monthYear]) {
                        monthlyEarnings[monthYear] = 0;
                    }
                    monthlyEarnings[monthYear] += payment.amount || 0;
                } catch (dateError) {
                    console.error('Date parsing error:', dateError);
                }
            });
        });
        
        // Calculate total students across all courses
        const allStudentTransactions = transactions.filter(t =>
            instructorCourses.some(course => course.id === t.courseId) &&
            t.type === 'course_purchase'
        );
        studentCount = new Set(allStudentTransactions.map(t => t.fromUser)).size;
        
        // Calculate platform fee (10% based on your data)
        const platformFee = 0.1; // 10% platform fee
        const grossEarnings = totalEarnings / (1 - platformFee);
        const platformFeeAmount = grossEarnings * platformFee;
        
        console.log('Earnings calculated:', {
            totalEarnings,
            pendingEarnings,      // ADDED
            paidEarnings,         // ADDED
            grossEarnings,
            platformFeeAmount,
            studentCount,
            courseCount: instructorCourses.length
        });
        
        res.json({
            success: true,
            earnings: {
                total: totalEarnings,
                pending: pendingEarnings,    // ADDED - This is what frontend needs
                paid: paidEarnings,          // ADDED - This is what frontend needs
                gross: grossEarnings,
                platformFee: platformFeeAmount,
                feePercentage: platformFee * 100,
                studentCount: studentCount,
                courseCount: instructorCourses.length,
                monthly: Object.entries(monthlyEarnings).map(([month, amount]) => ({
                    month,
                    amount: amount,
                    formattedAmount: formatCurrency ? formatCurrency(amount) : `$${amount.toFixed(2)}`
                })),
                byCourse: courseEarnings.map(course => ({
                    ...course,
                    formattedRevenue: formatCurrency ? formatCurrency(course.revenue) : `$${course.revenue.toFixed(2)}`
                })),
                instructorId: instructorId
            }
        });
    } catch (error) {
        console.error('Get earnings error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};
// Add new chapter
const addChapter = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { title, content, description, videoUrl, slides, duration } = req.body;
        
        let courses = await readJsonFile('courses.json');
        
        // Ensure courses is an array
        if (!Array.isArray(courses)) {
            courses = [];
        }
        
        const courseIndex = courses.findIndex(c => c.id === courseId);
        
        if (courseIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Course not found'
            });
        }

        // Check if user is the instructor
        if (courses[courseIndex].instructor !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to add chapters to this course'
            });
        }

        // Ensure chapters array exists
        if (!courses[courseIndex].chapters) {
            courses[courseIndex].chapters = [];
        }

        // Create new chapter
        const newChapter = {
            id: `ch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            title,
            content: content || '',
            description: description || '',
            videoUrl: videoUrl || '',
            slides: slides || [],
            duration: parseInt(duration) || 0,
            order: courses[courseIndex].chapters.length + 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        // Add chapter to course
        courses[courseIndex].chapters.push(newChapter);
        
        // Update course's updatedAt
        courses[courseIndex].updatedAt = new Date().toISOString();

        await writeJsonFile('courses.json', courses);

        res.json({
            success: true,
            message: 'Chapter added successfully',
            chapter: newChapter
        });
    } catch (error) {
        console.error('Add chapter error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// Update chapter
const updateChapter = async (req, res) => {
    try {
        const { chapterId } = req.params;
        const { title, content, videoUrl, slides, duration, description } = req.body;
        
        let courses = await readJsonFile('courses.json');
        
        // Ensure courses is an array
        if (!Array.isArray(courses)) {
            courses = [];
        }
        
        // Find the course containing this chapter
        let courseIndex = -1;
        let chapterIndex = -1;
        
        for (let i = 0; i < courses.length; i++) {
            if (courses[i].chapters && Array.isArray(courses[i].chapters)) {
                const chapterIdx = courses[i].chapters.findIndex(ch => ch.id === chapterId);
                if (chapterIdx !== -1) {
                    courseIndex = i;
                    chapterIndex = chapterIdx;
                    break;
                }
            }
        }
        
        if (courseIndex === -1 || chapterIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Chapter not found'
            });
        }

        // Check if user is the instructor
        if (courses[courseIndex].instructor !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to modify this chapter'
            });
        }

        // Update chapter
        courses[courseIndex].chapters[chapterIndex] = {
            ...courses[courseIndex].chapters[chapterIndex],
            title,
            content: content || '',
            description: description || courses[courseIndex].chapters[chapterIndex].description,
            videoUrl: videoUrl || '',
            slides: slides || [],
            duration: parseInt(duration) || 0,
            updatedAt: new Date().toISOString()
        };

        await writeJsonFile('courses.json', courses);

        res.json({
            success: true,
            message: 'Chapter updated successfully',
            chapter: courses[courseIndex].chapters[chapterIndex]
        });
    } catch (error) {
        console.error('Update chapter error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// Delete chapter
const deleteChapter = async (req, res) => {
    try {
        const { chapterId } = req.params;
        
        let courses = await readJsonFile('courses.json');
        
        // Ensure courses is an array
        if (!Array.isArray(courses)) {
            courses = [];
        }
        
        // Find the course containing this chapter
        let courseIndex = -1;
        let chapterIndex = -1;
        
        for (let i = 0; i < courses.length; i++) {
            if (courses[i].chapters && Array.isArray(courses[i].chapters)) {
                const chapterIdx = courses[i].chapters.findIndex(ch => ch.id === chapterId);
                if (chapterIdx !== -1) {
                    courseIndex = i;
                    chapterIndex = chapterIdx;
                    break;
                }
            }
        }
        
        if (courseIndex === -1 || chapterIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Chapter not found'
            });
        }

        // Check if user is the instructor
        if (courses[courseIndex].instructor !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to delete this chapter'
            });
        }

        // Remove chapter
        courses[courseIndex].chapters.splice(chapterIndex, 1);
        
        // Update chapter orders
        if (courses[courseIndex].chapters && Array.isArray(courses[courseIndex].chapters)) {
            courses[courseIndex].chapters.forEach((chapter, index) => {
                chapter.order = index + 1;
            });
        }

        await writeJsonFile('courses.json', courses);

        res.json({
            success: true,
            message: 'Chapter deleted successfully'
        });
    } catch (error) {
        console.error('Delete chapter error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// Add new quiz
const addQuiz = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { question, description, options, correctAnswer, points, title } = req.body;
        
        let courses = await readJsonFile('courses.json');
        
        // Ensure courses is an array
        if (!Array.isArray(courses)) {
            courses = [];
        }
        
        const courseIndex = courses.findIndex(c => c.id === courseId);
        
        if (courseIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Course not found'
            });
        }

        // Check if user is the instructor
        if (courses[courseIndex].instructor !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to add quizzes to this course'
            });
        }

        // Ensure quizzes array exists
        if (!courses[courseIndex].quizzes) {
            courses[courseIndex].quizzes = [];
        }

        // Create new quiz
        const newQuiz = {
            id: `qz_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            title: title || question || 'Untitled Quiz',
            question: question || '',
            description: description || '',
            options: options || [],
            correctAnswer: parseInt(correctAnswer) || 0,
            points: parseInt(points) || 10,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        // Add quiz to course
        courses[courseIndex].quizzes.push(newQuiz);
        
        // Update course's updatedAt
        courses[courseIndex].updatedAt = new Date().toISOString();

        await writeJsonFile('courses.json', courses);

        res.json({
            success: true,
            message: 'Quiz added successfully',
            quiz: newQuiz
        });
    } catch (error) {
        console.error('Add quiz error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// Update quiz
const updateQuiz = async (req, res) => {
    try {
        const { quizId } = req.params;
        const { question, options, correctAnswer, points, description, title } = req.body;
        
        let courses = await readJsonFile('courses.json');
        
        // Ensure courses is an array
        if (!Array.isArray(courses)) {
            courses = [];
        }
        
        // Find the course containing this quiz
        let courseIndex = -1;
        let quizIndex = -1;
        
        for (let i = 0; i < courses.length; i++) {
            if (courses[i].quizzes && Array.isArray(courses[i].quizzes)) {
                const quizIdx = courses[i].quizzes.findIndex(q => q.id === quizId);
                if (quizIdx !== -1) {
                    courseIndex = i;
                    quizIndex = quizIdx;
                    break;
                }
            }
        }
        
        if (courseIndex === -1 || quizIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Quiz not found'
            });
        }

        // Check if user is the instructor
        if (courses[courseIndex].instructor !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to modify this quiz'
            });
        }

        // Update quiz
        courses[courseIndex].quizzes[quizIndex] = {
            ...courses[courseIndex].quizzes[quizIndex],
            title: title || question || courses[courseIndex].quizzes[quizIndex].title,
            question: question || courses[courseIndex].quizzes[quizIndex].question,
            description: description || courses[courseIndex].quizzes[quizIndex].description,
            options: options || [],
            correctAnswer: parseInt(correctAnswer) || 0,
            points: parseInt(points) || 10
        };

        await writeJsonFile('courses.json', courses);

        res.json({
            success: true,
            message: 'Quiz updated successfully',
            quiz: courses[courseIndex].quizzes[quizIndex]
        });
    } catch (error) {
        console.error('Update quiz error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// Delete quiz
const deleteQuiz = async (req, res) => {
    try {
        const { quizId } = req.params;
        
        let courses = await readJsonFile('courses.json');
        
        // Ensure courses is an array
        if (!Array.isArray(courses)) {
            courses = [];
        }
        
        // Find the course containing this quiz
        let courseIndex = -1;
        let quizIndex = -1;
        
        for (let i = 0; i < courses.length; i++) {
            if (courses[i].quizzes && Array.isArray(courses[i].quizzes)) {
                const quizIdx = courses[i].quizzes.findIndex(q => q.id === quizId);
                if (quizIdx !== -1) {
                    courseIndex = i;
                    quizIndex = quizIdx;
                    break;
                }
            }
        }
        
        if (courseIndex === -1 || quizIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Quiz not found'
            });
        }

        // Check if user is the instructor
        if (courses[courseIndex].instructor !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to delete this quiz'
            });
        }

        // Remove quiz
        courses[courseIndex].quizzes.splice(quizIndex, 1);

        await writeJsonFile('courses.json', courses);

        res.json({
            success: true,
            message: 'Quiz deleted successfully'
        });
    } catch (error) {
        console.error('Delete quiz error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// Update course
const updateCourse = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { title, description, category, price, thumbnail, objectives } = req.body;
        
        let courses = await readJsonFile('courses.json');
        
        // Ensure courses is an array
        if (!Array.isArray(courses)) {
            courses = [];
        }
        
        const courseIndex = courses.findIndex(c => c.id === courseId);
        
        if (courseIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Course not found'
            });
        }

        // Check if user is the instructor
        if (courses[courseIndex].instructor !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to modify this course'
            });
        }

        // Update course
        courses[courseIndex] = {
            ...courses[courseIndex],
            title,
            description,
            category,
            price: parseFloat(price) || 0,
            thumbnail: thumbnail || courses[courseIndex].thumbnail,
            objectives: objectives || courses[courseIndex].objectives,
            updatedAt: new Date().toISOString()
        };

        await writeJsonFile('courses.json', courses);

        res.json({
            success: true,
            message: 'Course updated successfully',
            course: courses[courseIndex]
        });
    } catch (error) {
        console.error('Update course error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// Delete course
const deleteCourse = async (req, res) => {
    try {
        const { courseId } = req.params;
        
        let courses = await readJsonFile('courses.json');
        
        // Ensure courses is an array
        if (!Array.isArray(courses)) {
            courses = [];
        }
        
        const courseIndex = courses.findIndex(c => c.id === courseId);
        
        if (courseIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Course not found'
            });
        }

        // Check if user is the instructor
        if (courses[courseIndex].instructor !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to delete this course'
            });
        }

        // Remove course
        courses.splice(courseIndex, 1);

        await writeJsonFile('courses.json', courses);

        res.json({
            success: true,
            message: 'Course deleted successfully'
        });
    } catch (error) {
        console.error('Delete course error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// Export all functions
module.exports = {
    createCourse, // ADDED THIS
    getMyCourses,
    getEarnings,
    addChapter,
    updateChapter,
    deleteChapter,
    addQuiz,
    updateQuiz,
    deleteQuiz,
    updateCourse,
    deleteCourse
};