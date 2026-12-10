const express = require('express');
const {
    registerUser,
    loginUser,
    logoutUser,
    getCurrentUser
} = require('../controllers/authController');
const { verifyToken } = require('../middlewares/authMiddlewares');

const authRouter = express.Router();

authRouter.post('/register', registerUser);
authRouter.post('/login', loginUser);
authRouter.post('/logout', logoutUser);
authRouter.get('/me', verifyToken, getCurrentUser);

module.exports = authRouter;