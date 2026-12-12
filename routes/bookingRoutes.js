const express = require('express');
const {
    getAvailableSlots,
    createBooking,
    getMyBookings,
    cancelBooking,
    getAllBookings,
    assignMechanic,
    getMechanicJobs,
    updateBookingStatus
} = require('../controllers/bookingController');
const {
    verifyToken,
    verifyAdmin,
    verifyMechanic
} = require('../middlewares/authMiddlewares');

const bookingRouter = express.Router();

// Public slot availability helper
bookingRouter.get('/available-slots', getAvailableSlots);

// Customer routes
bookingRouter.post('/', verifyToken, createBooking);
bookingRouter.get('/my-bookings', verifyToken, getMyBookings);
bookingRouter.put('/:id/cancel', verifyToken, cancelBooking);

// Mechanic routes
bookingRouter.get('/mechanic/my-jobs', verifyMechanic, getMechanicJobs);
bookingRouter.put('/:id/status', verifyMechanic, updateBookingStatus);

// Admin routes
bookingRouter.get('/', verifyAdmin, getAllBookings);
bookingRouter.put('/:id/assign', verifyAdmin, assignMechanic);

module.exports = bookingRouter;