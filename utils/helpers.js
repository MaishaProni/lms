const { v4: uuidv4 } = require('uuid');

// Generate unique ID
const generateId = () => uuidv4();

// Generate transaction ID
const generateTransactionId = () => {
    return `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
};

// Generate certificate ID
const generateCertificateId = () => {
    return `CERT-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
};

// Format currency
const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
};

// Calculate instructor payment (90% of course price)
const calculateInstructorPayment = (coursePrice) => {
    return coursePrice * 0.9;
};

module.exports = {
    generateId,
    generateTransactionId,
    generateCertificateId,
    formatCurrency,
    calculateInstructorPayment
};