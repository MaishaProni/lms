const { readJsonFile, writeJsonFile } = require('../utils/database');
const { generateId } = require('../utils/helpers');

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

const getCourseById = async (req, res) => {
    try {
        const { id } = req.params;
        const courses = await readJsonFile('courses.json');
        const users = await readJsonFile('users.json');
        
        const course = courses.find(c => c.id === id);
        if (!course) {
            return res.status(404).json({
                success: false,
                message: 'Course not found'
            });
        }

        // Populate instructor details
        const instructor = users.find(u => u.id === course.instructor);
        const courseWithDetails = {
            ...course,
            instructorDetails: instructor ? {
                name: instructor.name,
                email: instructor.email
            } : null
        };

        res.json({
            success: true,
            course: courseWithDetails
        });
    } catch (error) {
        console.error('Get course error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const createCourse = async (req, res) => {
    try {
        const { title, description, price, category, chapters, quizzes } = req.body;
        
        // Validate max courses (5 total)
        const courses = await readJsonFile('courses.json');
        if (courses.length >= 5) {
            return res.status(400).json({
                success: false,
                message: 'Maximum of 5 courses allowed'
            });
        }

        const newCourse = {
            id: generateId(),
            title,
            description,
            instructor: req.user.userId,
            price: parseFloat(price) || 0,
            category,
            thumbnail: req.body.thumbnail || '',
            chapters: chapters || [],
            quizzes: quizzes || [],
            totalStudents: 0,
            isActive: true,
            createdAt: new Date().toISOString()
        };

        courses.push(newCourse);
        await writeJsonFile('courses.json', courses);

        res.status(201).json({
            success: true,
            message: 'Course created successfully',
            course: newCourse
        });
    } catch (error) {
        console.error('Create course error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const updateCourse = async (req, res) => {
    try {
        const { id } = req.params;
        const updates = req.body;
        
        let courses = await readJsonFile('courses.json');
        const courseIndex = courses.findIndex(c => c.id === id);
        
        if (courseIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Course not found'
            });
        }

        // Check if user is the instructor
        if (courses[courseIndex].instructor !== req.user.userId && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to update this course'
            });
        }

        // Update course
        courses[courseIndex] = {
            ...courses[courseIndex],
            ...updates,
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
            message: 'Server error'
        });
    }
};

module.exports = {
    getAllCourses,
    getCourseById,
    createCourse,
    updateCourse
};