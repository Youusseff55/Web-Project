const bcrypt = require('bcrypt');
const { db } = require('../db');
const {
    sanitizeInput,
    validateRequired,
    validateEmail,
    validatePassword
} = require('../utils/validators');
const { signToken } = require('../utils/signToken');

const registerUser = async (req, res) => {
    const { username, email, password } = req.body;

    const cleanUsername = sanitizeInput(username);
    const cleanEmail = sanitizeInput(email);

    const requiredError = validateRequired(
        { username: cleanUsername, email: cleanEmail, password },
        ['username', 'email', 'password']
    );
    if (requiredError) return res.status(400).json({ message: requiredError });

    const emailError = validateEmail(cleanEmail);
    if (emailError) return res.status(400).json({ message: emailError });

    const passwordError = validatePassword(password);
    if (passwordError) return res.status(400).json({ message: passwordError });

    try {
        const hashedPassword = await bcrypt.hash(password, 12);

        const [result] = await db.query(
            'INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, ROLE) VALUES (?, ?, ?, ?)',
            [cleanUsername, cleanEmail, hashedPassword, 'user']
        );

        const token = signToken(result.insertId, 'user');

        res.cookie('jwt', token, {
            httpOnly: true,   
            secure: false,    
            sameSite: 'lax',  
            maxAge: 60 * 60 * 1000 
        });

        return res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: result.insertId,
                username: cleanUsername,
                email: cleanEmail,
                role: 'user'
            }
        });
    } catch (error) {
        console.error('Error during user registration:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Email already exists' });
        }
        return res.status(500).json({ message: 'Registration error' });
    }
};

const loginUser = async (req, res) => {
    const { email, password } = req.body;
    const cleanEmail = sanitizeInput(email);

    if (!cleanEmail || !password) {
        return res.status(400).json({ message: 'Please provide both email and password.' });
    }

    try {
        const [users] = await db.query(
            'SELECT * FROM USERS WHERE EMAIL = ? AND IS_ACTIVE = TRUE',
            [cleanEmail]
        );

        if (users.length === 0) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.PASSWORD);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const token = signToken(user.ID, user.ROLE);

        res.cookie('jwt', token, {
            httpOnly: true,
            secure: false,
            sameSite: 'lax',
            maxAge: 60 * 60 * 1000
        });

        return res.status(200).json({
            message: 'User logged in successfully',
            user: {
                id: user.ID,
                username: user.USERNAME,
                email: user.EMAIL,
                role: user.ROLE
            }
        });
    } catch (error) {
        return res.status(500).json({ message: 'Login error' });
    }
};

const logoutUser = (req, res) => {
    res.clearCookie('jwt', {
        httpOnly: true,
        secure: false,
        sameSite: 'lax'
    });

    return res.status(200).json({ message: 'User logged out successfully' });
};

const getCurrentUser = async (req, res) => {
    try {
        const [users] = await db.query(
            'SELECT ID, USERNAME, EMAIL, ROLE FROM USERS WHERE ID = ? AND IS_ACTIVE = TRUE',
            [req.user.id]
        );
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        return res.status(200).json({ user: users[0] });
    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};

module.exports = {
    registerUser,
    loginUser,
    logoutUser,
    getCurrentUser
};