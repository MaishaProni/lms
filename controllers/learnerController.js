const { readJsonFile, writeJsonFile } = require('../utils/database');
const { generateId, generateCertificateId } = require('../utils/helpers');

const updateBankDetails = async (req, res) => {
    try {
        const { accountNumber, secretKey } = req.body;
        
        let users = await readJsonFile('users.json');
        const userIndex = users.findIndex(u => u.id === req.user.userId);
        
        if (userIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Update bank details
        users[userIndex].bankDetails = {
            accountNumber,
            secretKey,
            balance: users[userIndex].bankDetails?.balance || 10000
        };

        await writeJsonFile('users.json', users);

        res.json({
            success: true,
            message: 'Bank details updated successfully',
            bankDetails: users[userIndex].bankDetails
        });
    } catch (error) {
        console.error('Update bank details error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const getMyCourses = async (req, res) => {
    try {
        const users = await readJsonFile('users.json');
        const courses = await readJsonFile('courses.json');
        
        const user = users.find(u => u.id === req.user.userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Get course details for enrolled courses
        const enrolledCourses = user.enrolledCourses.map(enrollment => {
            const course = courses.find(c => c.id === enrollment.courseId);
            return {
                ...enrollment,
                courseDetails: course ? {
                    title: course.title,
                    description: course.description,
                    instructor: course.instructor,
                    thumbnail: course.thumbnail
                } : null
            };
        });

        res.json({
            success: true,
            enrolledCourses
        });
    } catch (error) {
        console.error('Get enrolled courses error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const getCertificates = async (req, res) => {
    try {
        const certificates = await readJsonFile('certificates.json');
        const courses = await readJsonFile('courses.json');
        
        const userCertificates = certificates.filter(c => c.learnerId === req.user.userId);
        
        // Add course details to certificates
        const certificatesWithDetails = userCertificates.map(cert => {
            const course = courses.find(c => c.id === cert.courseId);
            return {
                ...cert,
                courseDetails: course ? {
                    title: course.title,
                    instructor: course.instructor
                } : null
            };
        });

        res.json({
            success: true,
            certificates: certificatesWithDetails
        });
    } catch (error) {
        console.error('Get certificates error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// const submitQuiz = async (req, res) => {
//     try {
//         const { courseId } = req.params;
//         const { answers } = req.body; // Array of answer indices
        
//         // Get course
//         let courses = await readJsonFile('courses.json');
//         const course = courses.find(c => c.id === courseId);
        
//         if (!course) {
//             return res.status(404).json({
//                 success: false,
//                 message: 'Course not found'
//             });
//         }

//         // Calculate score
//         let score = 0;
//         course.quizzes.forEach((quiz, index) => {
//             if (answers[index] === quiz.correctAnswer) {
//                 score += quiz.points;
//             }
//         });

//         const totalPoints = course.quizzes.reduce((sum, q) => sum + q.points, 0);
//         const percentage = (score / totalPoints) * 100;
//         const passingScore = 70; // 70% passing

//         if (percentage >= passingScore) {
//             // Generate certificate
//             const certificateId = generateCertificateId();
//             const newCertificate = {
//                 id: generateId(),
//                 learnerId: req.user.userId,
//                 courseId,
//                 certificateId,
//                 issueDate: new Date().toISOString(),
//                 score: percentage,
//                 downloadUrl: `/certificates/${certificateId}.pdf`
//             };

//             // Save certificate
//             let certificates = await readJsonFile('certificates.json');
//             certificates.push(newCertificate);
//             await writeJsonFile('certificates.json', certificates);

//             // Update user's enrollment status
//             let users = await readJsonFile('users.json');
//             const userIndex = users.findIndex(u => u.id === req.user.userId);
            
//             if (userIndex !== -1) {
//                 const enrollmentIndex = users[userIndex].enrolledCourses.findIndex(
//                     ec => ec.courseId === courseId
//                 );
                
//                 if (enrollmentIndex !== -1) {
//                     users[userIndex].enrolledCourses[enrollmentIndex].completed = true;
//                     users[userIndex].enrolledCourses[enrollmentIndex].progress = 100;
//                     await writeJsonFile('users.json', users);
//                 }
//             }

//             res.json({
//                 success: true,
//                 message: 'Congratulations! You passed the quiz',
//                 certificate: newCertificate,
//                 score: percentage
//             });
//         } else {
//             res.json({
//                 success: false,
//                 message: `You scored ${percentage.toFixed(2)}%. You need at least ${passingScore}% to pass.`,
//                 score: percentage
//             });
//         }
//     } catch (error) {
//         console.error('Submit quiz error:', error);
//         res.status(500).json({
//             success: false,
//             message: 'Server error'
//         });
//     }
// };
// In your learnerController.js, update the submitQuiz function:


const submitQuiz = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { answers } = req.body; // Array of answer indices
        const userId = req.user.userId;
        
        console.log('Quiz submission received:', { courseId, userId, answersLength: answers?.length });
        
        // Get course
        let courses = await readJsonFile('courses.json');
        const course = courses.find(c => c.id === courseId);
        
        if (!course) {
            return res.status(404).json({
                success: false,
                message: 'Course not found'
            });
        }

        console.log('Course found:', course.title);
        
        // Get user
        let users = await readJsonFile('users.json');
        const user = users.find(u => u.id === userId);
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        console.log('User found:', user.name);
        
        // Check if user is enrolled
        const enrolledCourse = user.enrolledCourses?.find(ec => ec.courseId === courseId);
        
        if (!enrolledCourse) {
            return res.status(403).json({
                success: false,
                message: 'You are not enrolled in this course'
            });
        }

        console.log('User is enrolled in course');
        
        // Check if already has certificate
        const hasCertificate = user.certificates?.some(cert => cert.courseId === courseId);
        if (hasCertificate) {
            return res.status(400).json({
                success: false,
                message: 'You have already completed this quiz'
            });
        }

        console.log('No existing certificate found');
        
        // Calculate score
        let score = 0;
        let correctAnswers = 0;
        const results = [];

        if (course.quizzes && course.quizzes.length > 0) {
            console.log('Processing', course.quizzes.length, 'questions');
            
            course.quizzes.forEach((question, index) => {
                const userAnswer = answers[index];
                const isCorrect = userAnswer === question.correctAnswer;
                
                if (isCorrect) {
                    score += question.points || 10;
                    correctAnswers++;
                }
                
                results.push({
                    questionId: question.id,
                    userAnswer: userAnswer,
                    correctAnswer: question.correctAnswer,
                    isCorrect: isCorrect,
                    points: isCorrect ? (question.points || 10) : 0
                });
            });
        } else {
            console.log('No quizzes found in course');
        }

        const totalPoints = course.quizzes.reduce((sum, q) => sum + (q.points || 10), 0);
        const percentage = totalPoints > 0 ? (score / totalPoints) * 100 : 0;
        const passed = percentage >= 70;

        console.log('Quiz results:', { score, totalPoints, percentage, passed });
        
        // Generate certificate if passed
        let certificateId = null;
        if (passed) {
            certificateId = generateCertificateId();
            console.log('Generating certificate:', certificateId);
            
            // Add certificate to user
            const certificate = {
                id: generateId(),
                userId: userId,
                courseId: courseId,
                courseTitle: course.title,
                score: percentage,
                date: new Date().toISOString(),
                downloadUrl: `/certificates/${certificateId}.png`
            };

            // Initialize certificates array if it doesn't exist
            if (!user.certificates) user.certificates = [];
            user.certificates.push(certificate);

            // Also save to certificates.json
            let certificates = await readJsonFile('certificates.json');
            certificates.push({
                id: certificate.id,
                certificateId: certificateId,
                learnerId: userId,
                courseId: courseId,
                issueDate: certificate.date,
                score: percentage,
                downloadUrl: certificate.downloadUrl
            });
            await writeJsonFile('certificates.json', certificates);

            // Update course progress to completed
            const courseIndex = user.enrolledCourses.findIndex(ec => ec.courseId === courseId);
            if (courseIndex !== -1) {
                user.enrolledCourses[courseIndex].progress = 100;
                user.enrolledCourses[courseIndex].completed = true;
                user.enrolledCourses[courseIndex].completedAt = new Date().toISOString();
            }

            // Update user in users array
            const userIndex = users.findIndex(u => u.id === userId);
            if (userIndex !== -1) {
                users[userIndex] = user;
                await writeJsonFile('users.json', users);
            }
        }

        console.log('Sending response...');
        
        return res.json({
            success: true,
            score: percentage,
            correctAnswers: correctAnswers,
            totalQuestions: course.quizzes?.length || 0,
            passed: passed,
            certificateId: certificateId,
            certificate: {
                id: certificateId,
                courseTitle: course.title,
                userName: user.name,
                date: new Date().toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                }),
                score: percentage
            },
            results: results
        });

    } catch (error) {
        console.error('Error submitting quiz:', error);
        return res.status(500).json({
            success: false,
            message: 'Error submitting quiz: ' + error.message
        });
    }
};

module.exports = {
    updateBankDetails,
    getMyCourses,
    getCertificates,
    submitQuiz
};