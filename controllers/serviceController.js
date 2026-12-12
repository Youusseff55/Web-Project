const { db } = require('../db');
const { sanitizeInput } = require('../utils/validators');

const VALID_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];


const formatAvailableDays = (daysInput) => {
    if (!daysInput || typeof daysInput !== 'string') return null;

    const daysArray = daysInput
        .split(',')
        .map((day) => {
            const clean = day.trim().toLowerCase();
            return clean.charAt(0).toUpperCase() + clean.slice(1);
        })
        .filter((day) => day.length > 0);

    if (daysArray.length === 0) return null;

    const allValid = daysArray.every((day) => VALID_DAYS.includes(day));
    if (!allValid) return null;

    return [...new Set(daysArray)].join(',');
};


const retrieveAllServices = async (req, res) => {
    try {
        const [services] = await db.query(
            'SELECT * FROM SERVICES WHERE IS_ACTIVE = TRUE'
        );
        return res.status(200).json({
            status: 'success',
            results: services.length,
            data: services
        });
    } catch (error) {
        console.error('GET SERVICES ERROR:', error);
        return res.status(500).json({ message: 'Database error' });
    }
};


const getLastViewedService = async (req, res) => {
    const id = Number(req.cookies.lastViewedService);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(200).json({ data: null });
    }

    try {
        const [services] = await db.query(
            'SELECT * FROM SERVICES WHERE ID = ? AND IS_ACTIVE = TRUE',
            [id]
        );
        return res.status(200).json({ data: services[0] || null });
    } catch (error) {
        console.error('LAST VIEWED SERVICE ERROR:', error);
        return res.status(500).json({ message: 'Database error' });
    }
};


const retrieveServiceById = async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid service ID' });
    }

    try {
        const [services] = await db.query(
            'SELECT * FROM SERVICES WHERE ID = ? AND IS_ACTIVE = TRUE',
            [id]
        );
        if (services.length === 0) {
            return res.status(404).json({ message: 'Service not found' });
        }

        res.cookie('lastViewedService', String(id), {
            maxAge: 24 * 60 * 60 * 1000, // 24 hours
            httpOnly: true,
            secure: false,
            sameSite: 'lax'
        });

        return res.status(200).json({ data: services[0] });
    } catch (error) {
        console.error('GET SERVICE BY ID ERROR:', error);
        return res.status(500).json({ message: 'Database error' });
    }
};


const createService = async (req, res) => {
    const { service_name, category, price, duration_hours, available_days } = req.body;

    const cleanName = sanitizeInput(service_name);
    const cleanCategory = sanitizeInput(category);
    const formattedDays = formatAvailableDays(available_days);

    if (!cleanName || !cleanCategory || !price || !duration_hours || !available_days) {
        return res.status(400).json({ message: 'Please provide all required fields' });
    }

    if (Number(price) <= 0 || Number(duration_hours) <= 0) {
        return res.status(400).json({ message: 'Price and duration must be greater than 0' });
    }

    if (!formattedDays) {
        return res.status(400).json({
            message: 'Invalid available_days. Use comma-separated days: Sun, Mon, Tue, Wed, Thu, Fri, Sat'
        });
    }

    try {
        const [result] = await db.query(
            `INSERT INTO SERVICES (SERVICE_NAME, CATEGORY, PRICE, DURATION_HOURS, AVAILABLE_DAYS)
             VALUES (?, ?, ?, ?, ?)`,
            [cleanName, cleanCategory, Number(price), Number(duration_hours), formattedDays]
        );

        return res.status(201).json({
            message: 'Car service created successfully',
            service: {
                id: result.insertId,
                service_name: cleanName,
                category: cleanCategory,
                price: Number(price),
                duration_hours: Number(duration_hours),
                available_days: formattedDays
            }
        });
    } catch (error) {
        console.error('CREATE SERVICE ERROR:', error);
        return res.status(500).json({ message: 'Database error while creating service' });
    }
};

const updateService = async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid service ID' });
    }

    const { service_name, category, price, duration_hours, available_days } = req.body;

    try {
        const [existing] = await db.query(
            'SELECT * FROM SERVICES WHERE ID = ? AND IS_ACTIVE = TRUE',
            [id]
        );
        if (existing.length === 0) {
            return res.status(404).json({ message: 'Service not found' });
        }

        const current = existing[0];

        let updatedDays = current.AVAILABLE_DAYS;
        if (available_days !== undefined) {
            updatedDays = formatAvailableDays(available_days);
            if (!updatedDays) {
                return res.status(400).json({
                    message: 'Invalid available_days. Use comma-separated days: Sun, Mon, Tue, Wed, Thu, Fri, Sat'
                });
            }
        }

        const updatedName = service_name ? sanitizeInput(service_name) : current.SERVICE_NAME;
        const updatedCategory = category ? sanitizeInput(category) : current.CATEGORY;
        const updatedPrice = price !== undefined ? Number(price) : current.PRICE;
        const updatedDuration = duration_hours !== undefined ? Number(duration_hours) : current.DURATION_HOURS;

        if (updatedPrice <= 0 || updatedDuration <= 0) {
            return res.status(400).json({ message: 'Price and duration must be greater than 0' });
        }

        await db.query(
            `UPDATE SERVICES
             SET SERVICE_NAME = ?, CATEGORY = ?, PRICE = ?, DURATION_HOURS = ?, AVAILABLE_DAYS = ?
             WHERE ID = ?`,
            [updatedName, updatedCategory, updatedPrice, updatedDuration, updatedDays, id]
        );

        return res.status(200).json({ message: 'Car service updated successfully' });
    } catch (error) {
        console.error('UPDATE SERVICE ERROR:', error);
        return res.status(500).json({ message: 'Database error while updating service' });
    }
};


const deleteService = async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid service ID' });
    }

    try {
        const [result] = await db.query(
            'UPDATE SERVICES SET IS_ACTIVE = FALSE WHERE ID = ? AND IS_ACTIVE = TRUE',
            [id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Service not found or already inactive' });
        }
        return res.status(200).json({ message: 'Car service deactivated successfully' });
    } catch (error) {
        console.error('DELETE SERVICE ERROR:', error);
        return res.status(500).json({ message: 'Database error' });
    }
};

module.exports = {
    retrieveAllServices,
    getLastViewedService,
    retrieveServiceById,
    createService,
    updateService,
    deleteService
};