const express = require('express');
const {
    retrieveAllUsers,
    retrieveUserById,
    updateUserById,
    deleteUserById
} = require('../controllers/userController');
const { verifyToken, verifyAdmin } = require('../middlewares/authMiddlewares');

const userRouter = express.Router();


userRouter.get('/', verifyAdmin, retrieveAllUsers);
userRouter.delete('/:id', verifyAdmin, deleteUserById);

userRouter.get('/:id', verifyToken, retrieveUserById);
userRouter.put('/:id', verifyToken, updateUserById);

module.exports = userRouter;