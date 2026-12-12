const bcrypt = require('bcrypt');
const { db } = require('../db');
const {
    sanitizeInput,
    validateRequired,
    validateEmail,
    validatePassword
} = require('../utils/validators');

const createMechanic = async (req, res) => {
    const{ username, email, password, phone, experience_years } = req.body;

    const cleanUsername = sanitizeInput(username);
    const cleanEmail = sanitizeInput(email);

    const requiredError = validateRequired(
        {username: cleanUsername, email: cleanEmail, password, phone},
        ['username', 'email', 'password', 'phone']
    );

    if (requiredError) return res.status(400).json({
        message: requiredError
    });

    const emailError = validateEmail(cleanEmail);
    if (emailError) return res.status(400).json({
        message: emailError
    });

    const passwordError = validatePassword(password);
    if (passwordError) return res.status(400).json({
        message: passwordError
    });

    const exp = Number(experience_years);
    if (!Number.isInteger(exp) || exp<0) {
        return res.status(400).json({
            message: 'Valid experience years is required'
        });
    }

    try{
        const hashedPasssword = await bcrypt.hash(password, 12);

        const [userResult] = await db.query(
            'INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, ROLE) VALUES (?, ?, ?, ?)',
            [cleanUsername, cleanEmail, hashedPasssword, 'mechanic']
        );

        const userId = userResult.insertId;

        const [mechResult] = await db.query(
            'INSERT INTO MECHANICS (USER_ID, PHONE, EXPERIENCE_YEARS) VALUES (?, ?, ?)',
            [userId, phone.trim(), exp]
        );

        return res.status(201).json({
            message: 'Mechanic created successfully',
            mechanic: {
                mechanic_id: mechResult.insertId,
                user_id: userId,
                username: cleanUsername,
                email: cleanEmail,
                phone: phone.trim(),
                experience_years: exp
            }
        });
    } catch (error) {
        console.error('CREATE MECHANIC ERROR:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }
        return res.status(500).json({
            message: 'Database error while creating mechaic'
        });
    }
};

const getAllMechanics = async (req, res) => {
try {
        const query = `
            SELECT
                m.ID AS MECHANIC_ID,
                u.ID AS USER_ID,
                u.USERNAME,
                u.EMAIL,
                m.PHONE,
                m.EXPERIENCE_YEARS
            FROM MECHANICS AS m
            INNER JOIN USERS AS u ON m.USER_ID = u.ID
            WHERE m.IS_ACTIVE = TRUE AND u.IS_ACTIVE = TRUE
        `;

        const [mechanics] = await db.query(query);
        return res.status(200).json({
            status: 'success',
            results: mechanics.length,
            data: mechanics
        });

    } catch (error) {
        return res.status(500).json({ message: 'Database error' });
    }
};


const getAvailibleMechanics = async(req,res) =>{
    const {date, time_slot} = req.query;

    if(!date || !time_slot) {
        return res.status(400).json({
            message: 'Please provide both date and time_slot'
        });
    }

try {
        const query = `
            SELECT
                m.ID AS MECHANIC_ID,
                u.USERNAME,
                u.EMAIL,
                m.PHONE,
                m.EXPERIENCE_YEARS
            FROM MECHANICS AS m
            INNER JOIN USERS AS u ON m.USER_ID = u.ID
            WHERE m.IS_ACTIVE = TRUE
              AND u.IS_ACTIVE = TRUE
              AND m.ID NOT IN (
                  SELECT MECHANIC_ID FROM BOOKINGS
                  WHERE APPOINTMENT_DATE = ?
                    AND TIME_SLOT = ?
                    AND STATUS != 'Cancelled'
                    AND MECHANIC_ID IS NOT NULL
              )
        `;

        const [freeMechanics] = await db.query(query, [date, time_slot]);
        return res.status(200).json({
            status: 'success',
            results: freeMechanics.length,
            data: freeMechanics
        });
    }catch (error) {
        return res.status(500).json({message: 'Database Error'});
    }
};


const deleteMechanic = async (req, res) =>{
    const mechanicId = Number(req.params.id);
    if (!Number.isSafeInteger(mechanicId) || mechanicId <= 0) {
        return res.status(400).json({
            message: 'Invalid mechanic ID'
        });
    }

    try{
        const[rows] =await db.query(
            'SELECT USER_ID FROM MECHANICS WHERE ID = ? AND IS_ACTIVE = TRUE',
            [mechanicId]
        );

        if (rows.length === 0){
            return res.status(404).json({
                message: 'Mechanic not found or already Inactive'
            });
        }

        const userId = rows[0].USER_ID;

        await db.query('UPDATE MECHANICS SET IS_ACTIVE = FALSE WHERE ID = ?', [mechanicId]);
        await db.query('UPDATE USERS SET IS_ACTIVE = FALSE WHERE ID = ?', [userId]);

        return res.status(200).json({message: 'Mechanic deactivated successfully'});
    } catch (error){
        return res.status(500).json({message: 'Database error'});
    }
};

module.exports = {
    createMechanic,
    getAllMechanics,
    getAvailibleMechanics,
    deleteMechanic
}