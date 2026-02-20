const express = require('express');
const router = express.Router();
const { processPayment, getBalance, verifyTransaction, checkBalanceByCredentials } = require('../controllers/bankController');

router.post('/process-payment', processPayment);
router.get('/balance/:userId', getBalance);
router.post('/verify-transaction', verifyTransaction);
router.post('/check-balance', checkBalanceByCredentials);

module.exports = router;