const express = require('express');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const cors = require('cors');

const authRouter = require('./routes/authRoutes');
const mechanicRouter = require('./routes/mechanicRoutes');
const serviceRouter = require('./routes/serviceRoutes');
const bookingRouter = require('./routes/bookingRoutes');
const userRouter = require('./routes/userRoutes');

const app = express();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { message: 'Too many requests from this IP, please try again later.' }
});

app.use(express.json());
app.use(cors({
  origin: ['http://127.0.0.1:5500', 'http://localhost:5500'],
  credentials: true
}));
app.use(cookieParser());
app.use(limiter);

app.use('/auth', authRouter);
app.use('/mechanics', mechanicRouter);
app.use('/services', serviceRouter);
app.use('/bookings', bookingRouter);
app.use('/users', userRouter);

app.get('/', (req, res) => {
  res.status(200).json({ message: 'AutoCare API is online' });
});

module.exports = { app };