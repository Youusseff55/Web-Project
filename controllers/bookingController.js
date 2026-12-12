const {db} = require('../db');
const {sanitizeInput} = require('../utils/validators');

const VALID_TIME_SLOTS = ['09:00', '11:00', '13:00', '15:00', '17:00'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getDayName = (dateString) => {
    const dateObj = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(dateObj.getTime())) return null;
    return DAY_NAMES[dateObj.getDay()];
};


const getAvailableSlots = async (req, res) => {
    const {service_id, date} = req.query;
    const serviceId = Number(service_id);

    if (!Number.isSafeInteger(serviceId) || serviceId <= 0 || !date) {
        return res.status(400).json({message: 'Please provide valid service_id and date (YYYY-MM-DD)'});
    }

    const dayName = getDayName(date);
    if(!dayName) {
        return res.status(400).json({message: 'Invalid date format. Use YYYY-MM-DD'});
    }

    try{
        const[services] = await db.query(
            'SELECT SERVICE_NAME, AVAILABLE_DAYS FROM SERVICES WHERE ID = ? AND IS_ACTIVE = TRUE',
            [serviceId]
        );

        if (services.length === 0){
            return res.status(404).json({message: 'Service not found'});
        }

        const allowedDays = services[0].AVAILABLE_DAYS.split(',');
        if (!allowedDays.includes(dayName)) {
            return res.status(200).json({
                available_slots:[],
                message: `${services[0].SERVICE_NAME} is only available on: ${services[0].AVAILABLE_DAYS}`
            });
        }

        const [mechRows] = await db.query(
            'SELECT COUNT(*) AS total FROM MECHANICS WHERE IS_ACTIVE = TRUE'
        );

        const totalMechanics = mechRows[0].total;

        if (totalMechanics === 0) {
            return res.status(200).json({
                available_slots: [],
                message: 'No active mechanics available'
            });
        }

        const [bookingCounts] = await db.query(
            `SELECT TIME_SLOT, COUNT(*) AS booked
             FROM BOOKINGS
             WHERE APPOINTMENT_DATE = ? AND STATUS != 'Cancelled'
             GROUP BY TIME_SLOT`,
             [date]
        );

        const bookedMap = {};
        bookingCounts.forEach((row) => {
            bookedMap[row.TIME_SLOT] = row.booked;
        });

        const availableSlots = VALID_TIME_SLOTS.filter(
            (slot) => (bookedMap[slot] || 0) < totalMechanics
        );

        return res.status(200).json({
            date,
            day: dayName,
            total_mechanics: totalMechanics,
            available_slots: availableSlots
        });
    } catch (error) {
        console.error('GET AVAILABLE SLOTS ERROR:', error);
        return res.status(500).json({message: 'Database error'});
    }
};


const createBooking = async (req, res) => {
    const userId = req.user.id;
    const {service_id, car_model, plate_number, appointment_date, time_slot} = req.body

    const serviceId = Number(service_id);
    const cleanCar = sanitizeInput(car_model);
    const cleanPlate = sanitizeInput(plate_number);

    if(!Number.isSafeInteger(serviceId) || serviceId <= 0 || !cleanCar || !cleanPlate || !appointment_date || !time_slot) {
        return res.status(400).json({
            message: 'Please provide all required booking fields'
        });
    }

    if (!VALID_TIME_SLOTS.includes(time_slot)) {
        return res.status(400).json({
            message: `Invalid time_slot. Allowed slots: ${VALID_TIME_SLOTS.join(', ')}`
        });
    }
    const todayStr = new Date().toISOString().split('T')[0];
    if (appointment_date < todayStr) {
        return res.status(400).json({ message: 'Appointment date cannot be in the past' });
}
    const dayName = getDayName(appointment_date);
    if (!dayName) {
        return res.status(400).json({ message: 'Invalid appointment_date. Use YYYY-MM-DD' });
    }

    try {
        const [services] = await db.query(
            'SELECT SERVICE_NAME, AVAILABLE_DAYS FROM SERVICES WHERE ID = ? AND IS_ACTIVE = TRUE',
            [serviceId]
        );
        if (services.length === 0) {
            return res.status(404).json({ message: 'Service not found or inactive' });
        }

        const allowedDays = services[0].AVAILABLE_DAYS.split(',');

        if (!allowedDays.includes(dayName)) {
            return res.status(400).json({
                message: `This service is only available on: ${services[0].AVAILABLE_DAYS}`
            });
        }

        const [mechRows] =await db.query(
            'SELECT COUNT(*) AS total FROM MECHANICS WHERE IS_ACTIVE = TRUE'
        );
        const totalMechanics = mechRows[0].total;

        if (totalMechanics === 0 ) {
            return res.status(200).json({
                message: 'No active mechanics available for bookings'
            });
        }

        const [slotRows] = await db.query(
            `SELECT COUNT(*) AS booked
             FROM BOOKINGS
             WHERE APPOINTMENT_DATE = ? AND TIME_SLOT = ? AND STATUS != 'Cancelled'`,
            [appointment_date, time_slot]
        );

        if (slotRows[0].booked >= totalMechanics) {
            return res.status(200).json({
                message: 'Selected time slot is fully booked. Please choose another slot or date.'
            });
        }

        const [result] =await db.query(
            `INSERT INTO BOOKINGS (USER_ID, SERVICE_ID, CAR_MODEL, PLATE_NUMBER, APPOINTMENT_DATE, TIME_SLOT)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [userId, serviceId, cleanCar, cleanPlate, appointment_date, time_slot]
        );
        
        return res.status(201).json({
            message: 'Booking created successfully and is pending mechanic assignment',
            booking_id: result.insertId
        });
    } catch (error) {
        console.error('CREATE BOOKING ERROR: ', error);
        return res.status(500).json({message: 'Database error while creating booking'});
    }
};


const getMyBookings = async (req, res) => {
try {
        const query = `
            SELECT
                b.ID AS BOOKING_ID,
                s.SERVICE_NAME,
                s.CATEGORY,
                s.PRICE,
                b.CAR_MODEL,
                b.PLATE_NUMBER,
                DATE_FORMAT(b.APPOINTMENT_DATE, '%Y-%m-%d') AS APPOINTMENT_DATE,
                b.TIME_SLOT,
                b.STATUS,
                mu.USERNAME AS MECHANIC_NAME
            FROM BOOKINGS AS b
            INNER JOIN SERVICES AS s ON b.SERVICE_ID = s.ID
            LEFT JOIN MECHANICS AS m ON b.MECHANIC_ID = m.ID
            LEFT JOIN USERS AS mu ON m.USER_ID = mu.ID
            WHERE b.USER_ID = ?
            ORDER BY b.APPOINTMENT_DATE DESC, b.TIME_SLOT ASC
        `;
        const[bookings] = await db.query(query, [req.user.id]);
        return res.status(200).json({
            status:'success',
            results: bookings.length,
            data: bookings
        });
    } catch (error) {
        console.error('GET MY BOOKINGS ERROR: ', error);
        return res.status(500).json({message: 'database error'});
    }
};
const cancelBooking = async (req, res) => {
    const bookingId = Number(req.params.id);
    if (!Number.isSafeInteger(bookingId) || bookingId <= 0) {
        return res.status(400).json({ message: 'Invalid booking ID' });
    }

    try {
        const [rows] = await db.query(
            'SELECT USER_ID, STATUS FROM BOOKINGS WHERE ID = ?',
            [bookingId]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        if (rows[0].USER_ID !== req.user.id) {
            return res.status(403).json({ message: 'Access denied: you can only cancel your own bookings' });
        }

        if (rows[0].STATUS !== 'Pending' && rows[0].STATUS !== 'Confirmed') {
            return res.status(400).json({
                message: `Cannot cancel a booking that is already ${rows[0].STATUS}`
            });
        }

        await db.query(
            "UPDATE BOOKINGS SET STATUS = 'Cancelled' WHERE ID = ?",
            [bookingId]
        );

        return res.status(200).json({ message: 'Booking cancelled successfully' });
    } catch (error) {
        console.error('CANCEL BOOKING ERROR:', error);
        return res.status(500).json({ message: 'Database error' });
    }
};


const getAllBookings = async (req, res) => {
    try {
        const query = `
            SELECT
                b.ID AS BOOKING_ID,
                u.USERNAME AS CUSTOMER_NAME,
                u.EMAIL AS CUSTOMER_EMAIL,
                s.SERVICE_NAME,
                s.PRICE,
                b.CAR_MODEL,
                b.PLATE_NUMBER,
                DATE_FORMAT(b.APPOINTMENT_DATE, '%Y-%m-%d') AS APPOINTMENT_DATE,
                b.TIME_SLOT,
                b.STATUS,
                b.MECHANIC_ID,
                mu.USERNAME AS MECHANIC_NAME
            FROM BOOKINGS AS b
            INNER JOIN USERS AS u ON b.USER_ID = u.ID
            INNER JOIN SERVICES AS s ON b.SERVICE_ID = s.ID
            LEFT JOIN MECHANICS AS m ON b.MECHANIC_ID = m.ID
            LEFT JOIN USERS AS mu ON m.USER_ID = mu.ID
            ORDER BY b.APPOINTMENT_DATE DESC, b.TIME_SLOT ASC
        `;
        const [bookings] = await db.query(query);
        return res.status(200).json({
            status: 'success',
            results: bookings.length,
            data: bookings
        });
    } catch (error) {
        console.error('GET ALL BOOKINGS ERROR:', error);
        return res.status(500).json({ message: 'Database error' });
    }
};

const assignMechanic = async (req, res) => {
    const bookingId = Number(req.params.id);
    const mechanicId = Number(req.body.mechanic_id);

    if (!Number.isSafeInteger(bookingId) || bookingId <= 0 || !Number.isSafeInteger(mechanicId) || mechanicId <= 0) {
        return res.status(400).json({ message: 'Valid booking ID and mechanic_id are required' });
    }

    try {

        const [bookings] = await db.query(
            `SELECT ID, DATE_FORMAT(APPOINTMENT_DATE, '%Y-%m-%d') AS FORMATTED_DATE, TIME_SLOT, STATUS
             FROM BOOKINGS WHERE ID = ?`,
            [bookingId]
        );
        if (bookings.length === 0) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        const booking = bookings[0];
        if (booking.STATUS === 'Cancelled' || booking.STATUS === 'Completed') {
            return res.status(400).json({
                message: `Cannot assign mechanic to a ${booking.STATUS} booking`
            });
        }


        const [mechanics] = await db.query(
            'SELECT ID FROM MECHANICS WHERE ID = ? AND IS_ACTIVE = TRUE',
            [mechanicId]
        );
        if (mechanics.length === 0) {
            return res.status(404).json({ message: 'Mechanic not found or inactive' });
        }


        const [conflicts] = await db.query(
            `SELECT ID FROM BOOKINGS
             WHERE MECHANIC_ID = ?
               AND APPOINTMENT_DATE = ?
               AND TIME_SLOT = ?
               AND STATUS != 'Cancelled'
               AND ID != ?`,
            [mechanicId, booking.FORMATTED_DATE, booking.TIME_SLOT, bookingId]
        );
        if (conflicts.length > 0) {
            return res.status(409).json({
                message: 'This mechanic is already assigned to another booking at this date and time slot'
            });
        }


        await db.query(
            "UPDATE BOOKINGS SET MECHANIC_ID = ?, STATUS = 'Confirmed' WHERE ID = ?",
            [mechanicId, bookingId]
        );

        return res.status(200).json({
            message: 'Mechanic assigned and booking confirmed successfully'
        });
    } catch (error) {
        console.error('ASSIGN MECHANIC ERROR:', error);
        return res.status(500).json({ message: 'Database error while assigning mechanic' });
    }
};


const getMechanicJobs = async (req, res) => {
    try {
        const [mechRows] = await db.query(
            'SELECT ID FROM MECHANICS WHERE USER_ID = ? AND IS_ACTIVE = TRUE',
            [req.user.id]
        );
        if (mechRows.length === 0) {
            return res.status(404).json({ message: 'Mechanic profile not found' });
        }

        const mechanicId = mechRows[0].ID;

        const query = `
            SELECT
                b.ID AS BOOKING_ID,
                u.USERNAME AS CUSTOMER_NAME,
                s.SERVICE_NAME,
                s.DURATION_HOURS,
                b.CAR_MODEL,
                b.PLATE_NUMBER,
                DATE_FORMAT(b.APPOINTMENT_DATE, '%Y-%m-%d') AS APPOINTMENT_DATE,
                b.TIME_SLOT,
                b.STATUS
            FROM BOOKINGS AS b
            INNER JOIN USERS AS u ON b.USER_ID = u.ID
            INNER JOIN SERVICES AS s ON b.SERVICE_ID = s.ID
            WHERE b.MECHANIC_ID = ?
            ORDER BY b.APPOINTMENT_DATE ASC, b.TIME_SLOT ASC
        `;
        const [jobs] = await db.query(query, [mechanicId]);
        return res.status(200).json({
            status: 'success',
            results: jobs.length,
            data: jobs
        });
    } catch (error) {
        console.error('GET MECHANIC JOBS ERROR:', error);
        return res.status(500).json({ message: 'Database error' });
    }
};


const updateBookingStatus = async (req, res) => {
    const bookingId = Number(req.params.id);
    const { status } = req.body;
    const allowedStatuses = ['In Progress', 'Completed'];

    if (!Number.isSafeInteger(bookingId) || bookingId <= 0) {
        return res.status(400).json({ message: 'Invalid booking ID' });
    }

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            message: "Invalid status. Mechanics can only update status to 'In Progress' or 'Completed'"
        });
    }

    try {

        const [mechRows] = await db.query(
            'SELECT ID FROM MECHANICS WHERE USER_ID = ? AND IS_ACTIVE = TRUE',
            [req.user.id]
        );
        if (mechRows.length === 0) {
            return res.status(404).json({ message: 'Mechanic profile not found' });
        }

        const mechanicId = mechRows[0].ID;


        const [bookings] = await db.query(
            'SELECT MECHANIC_ID, STATUS FROM BOOKINGS WHERE ID = ?',
            [bookingId]
        );
        if (bookings.length === 0) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        if (bookings[0].MECHANIC_ID !== mechanicId) {
            return res.status(403).json({
                message: 'Access denied: this booking is not assigned to you'
            });
        }

        if (bookings[0].STATUS === 'Cancelled') {
            return res.status(400).json({ message: 'Cannot update a cancelled booking' });
        }


        await db.query(
            'UPDATE BOOKINGS SET STATUS = ? WHERE ID = ?',
            [status, bookingId]
        );

        return res.status(200).json({
            message: `Booking status updated to '${status}'`
        });
    } catch (error) {
        console.error('UPDATE BOOKING STATUS ERROR:', error);
        return res.status(500).json({ message: 'Database error while updating status' });
    }
};

module.exports = {
    getAvailableSlots,
    createBooking,
    getMyBookings,
    cancelBooking,
    getAllBookings,
    assignMechanic,
    getMechanicJobs,
    updateBookingStatus
};