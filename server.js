const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Import routes
const authRoutes = require('./routes/auth');
const courseRoutes = require('./routes/courses');
const instructorRoutes = require('./routes/instructor');
const learnerRoutes = require('./routes/learner');
const adminRoutes = require('./routes/admin');
const bankRoutes = require('./routes/bank');

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/instructor', instructorRoutes);
app.use('/api/learner', learnerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/bank', bankRoutes);

// Serve frontend
app.use(express.static('../frontend'));

// Initialize data
const { initData } = require('./utils/database');
initData();

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});