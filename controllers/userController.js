const bcrypt = require('bcrypt');
const { db } = require('../db');
const {
    sanitizeInput,
    validateEmail,
    validatePassword
} = require('../utils/validators');


const retrieveAllUsers = async (req, res) => {
    try {
        const query = 'SELECT ID, USERNAME, EMAIL, ROLE FROM USERS WHERE IS_ACTIVE = TRUE';
        const [users] = await db.query(query);

        return res.status(200).json({
            status: 'success',
            results: users.length,
            data: users
        });
    } catch (error) {
        console.error('RETRIEVE ALL USERS ERROR:', error);
        return res.status(500).json({
            message: 'Database error'
        });
    }
};


const retrieveUserById = async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid user ID' });
    }

    if (req.user.role !== 'admin' && req.user.id !== id) {
        return res.status(403).json({ message: 'Access denied' });
    }

    try {
        const query = 'SELECT ID, USERNAME, EMAIL, ROLE FROM USERS WHERE ID = ? AND IS_ACTIVE = TRUE';
        const [users] = await db.query(query, [id]);

        if (users.length === 0) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        return res.status(200).json({
            status: 'success',
            data: users[0]
        });
    } catch (error) {
        console.error('RETRIEVE USER BY ID ERROR:', error);
        return res.status(500).json({
            message: 'Database error'
        });
    }
};

// Admin or Account Owner: Partial update of a user by ID
const updateUserById = async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid user ID' });
    }

    if (req.user.role !== 'admin' && req.user.id !== id) {
        return res.status(403).json({ message: 'Access denied' });
    }

    const { username, email, password, role } = req.body;

    if (!username && !email && !password && !role) {
        return res.status(400).json({
            message: 'Please provide at least one field to update.'
        });
    }

    if (role && req.user.role !== 'admin') {
        return res.status(403).json({
            message: 'Access denied: only admin can change roles'
        });
    }

    if (role && role !== 'user' && role !== 'admin') {
        return res.status(400).json({
            message: "Role must be 'user' or 'admin'. Use POST /mechanics to create a mechanic."
        });
    }

    try {
        const [users] = await db.query(
            'SELECT * FROM USERS WHERE ID = ? AND IS_ACTIVE = TRUE',
            [id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        const current = users[0];
        const updatedUsername = username ? sanitizeInput(username) : current.USERNAME;
        const updatedEmail = email ? sanitizeInput(email) : current.EMAIL;
        const updatedRole = role || current.ROLE;

        if (!updatedUsername) {
            return res.status(400).json({ message: 'Username cannot be empty' });
        }

        if (email) {
            const emailError = validateEmail(updatedEmail);
            if (emailError) return res.status(400).json({ message: emailError });
        }

        let updatedPassword = current.PASSWORD;
        if (password) {
            const passwordError = validatePassword(password);
            if (passwordError) return res.status(400).json({ message: passwordError });
            updatedPassword = await bcrypt.hash(password, 12);
        }

        await db.query(
            `UPDATE USERS
             SET USERNAME = ?, EMAIL = ?, PASSWORD = ?, ROLE = ?
             WHERE ID = ?`,
            [updatedUsername, updatedEmail, updatedPassword, updatedRole, id]
        );

        const [updatedUser] = await db.query(
            'SELECT ID, USERNAME, EMAIL, ROLE FROM USERS WHERE ID = ?',
            [id]
        );

        return res.status(200).json({
            message: 'User updated successfully',
            data: updatedUser[0]
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Email already exists' });
        }
        console.error('UPDATE USER ERROR:', error);
        return res.status(500).json({
            message: 'Database error'
        });
    }
};


const deleteUserById = async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid user ID' });
    }

    if (id === req.user.id) {
        return res.status(400).json({ message: 'Admin cannot delete their own account' });
    }

    try {
        const [users] = await db.query(
            'SELECT ROLE FROM USERS WHERE ID = ? AND IS_ACTIVE = TRUE',
            [id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        await db.query('UPDATE USERS SET IS_ACTIVE = FALSE WHERE ID = ?', [id]);

        if (users[0].ROLE === 'mechanic') {
            await db.query('UPDATE MECHANICS SET IS_ACTIVE = FALSE WHERE USER_ID = ?', [id]);
        }

        return res.status(200).json({
            message: 'User deleted successfully'
        });
    } catch (error) {
        console.error('DELETE USER ERROR:', error);
        return res.status(500).json({
            message: 'Database error'
        });
    }
};

module.exports = {
    retrieveAllUsers,
    retrieveUserById,
    updateUserById,
    deleteUserById
};