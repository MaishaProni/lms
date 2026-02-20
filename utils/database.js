const fs = require('fs').promises;
const path = require('path');
const bcrypt = require('bcryptjs');

const dataDir = path.join(__dirname, '../data');

// Ensure data directory exists
const ensureDataDir = async () => {
    try {
        await fs.access(dataDir);
    } catch {
        await fs.mkdir(dataDir, { recursive: true });
    }
};

// Read JSON file
const readJsonFile = async (filename) => {
    try {
        const filePath = path.join(dataDir, filename);
        const data = await fs.readFile(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error(`Error reading ${filename}:`, error);
        return null;
    }
};

// Write JSON file
const writeJsonFile = async (filename, data) => {
    try {
        const filePath = path.join(dataDir, filename);
        await fs.writeFile(filePath, JSON.stringify(data, null, 2));
        return true;
    } catch (error) {
        console.error(`Error writing ${filename}:`, error);
        return false;
    }
};

// Initialize sample data
const initData = async () => {
    await ensureDataDir();
    
    // Check if users exist
    const users = await readJsonFile('users.json');
    if (!users || users.length === 0) {
        const hashedPassword = await bcrypt.hash('admin123', 10);
        const initialUsers = [
            {
                id: '1',
                name: 'Admin User',
                email: 'admin@lms.com',
                password: hashedPassword,
                role: 'admin',
                bankDetails: {
                    accountNumber: 'ADMIN001',
                    secretKey: 'admin-secret',
                    balance: 100000
                },
                enrolledCourses: [],
                createdAt: new Date().toISOString()
            },
            {
                id: '2',
                name: 'John Instructor',
                email: 'john@instructor.com',
                password: hashedPassword,
                role: 'instructor',
                bankDetails: {
                    accountNumber: 'INST001',
                    secretKey: 'john-secret',
                    balance: 5000
                },
                enrolledCourses: [],
                createdAt: new Date().toISOString()
            },
            {
                id: '3',
                name: 'Jane Learner',
                email: 'jane@learner.com',
                password: hashedPassword,
                role: 'learner',
                bankDetails: {
                    accountNumber: 'LEARN001',
                    secretKey: 'jane-secret',
                    balance: 10000
                },
                enrolledCourses: [],
                createdAt: new Date().toISOString()
            }
        ];
        await writeJsonFile('users.json', initialUsers);
    }

    // Check if courses exist
    const courses = await readJsonFile('courses.json');
    if (!courses || courses.length === 0) {
        const initialCourses = [
            {
                id: '1',
                title: 'Web Development Bootcamp',
                description: 'Learn full-stack web development from scratch',
                instructor: '2',
                price: 99,
                category: 'Web Development',
                thumbnail: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3',
                chapters: [
                    {
                        id: '1',
                        title: 'Introduction to HTML',
                        content: 'Learn the basics of HTML',
                        videoUrl: '',
                        slides: [],
                        duration: 60,
                        order: 1
                    }
                ],
                quizzes: [
                    {
                        id: '1',
                        question: 'What does HTML stand for?',
                        options: [
                            'Hyper Text Markup Language',
                            'High Tech Modern Language',
                            'Hyper Transfer Markup Language',
                            'Home Tool Markup Language'
                        ],
                        correctAnswer: 0,
                        points: 10
                    }
                ],
                totalStudents: 0,
                isActive: true,
                createdAt: new Date().toISOString()
            },
            {
                id: '2',
                title: 'Data Science Fundamentals',
                description: 'Master the basics of data science and machine learning',
                instructor: '2',
                price: 129,
                category: 'Data Science',
                thumbnail: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71',
                chapters: [],
                quizzes: [],
                totalStudents: 0,
                isActive: true,
                createdAt: new Date().toISOString()
            }
        ];
        await writeJsonFile('courses.json', initialCourses);
    }

    // Initialize other files
    const files = ['transactions.json', 'certificates.json'];
    for (const file of files) {
        const data = await readJsonFile(file);
        if (!data) {
            await writeJsonFile(file, []);
        }
    }
};

module.exports = {
    readJsonFile,
    writeJsonFile,
    initData
};