const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config();

const db= mysql.createPool({
    host: "localhost",
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

const createUserTable = `CREATE TABLE IF NOT EXISTS USERS (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    USERNAME VARCHAR(255) NOT NULL,
    EMAIL VARCHAR(255) UNIQUE NOT NULL,
    PASSWORD VARCHAR(255) NOT NULL,
    ROLE ENUM('admin', 'user') NOT NULL DEFAULT 'user',
    IS_ACTIVE BOOLEAN NOT NULL DEFAULT TRUE
);`;

const createServiceTable = `CREATE TABLE IF NOT EXISTS SERVICES (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    SERVICE_NAME VARCHAR(255) NOT NULL,
    CATEGORY VARCHAR(255) NOT NULL,
    PRICE DECIMAL(10, 2) NOT NULL,
    DURATION_HOURS DECIMAL(4,1) NOT NULL,
    IS_ACTIVE BOOLEAN NOT NULL DEFAULT TRUE
);`;

const createBookingTable = `CREATE TABLE IF NOT EXISTS BOOKINGS (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    USER_ID INT NOT NULL,
    SERVICE_ID INT NOT NULL,
    CAR_MODEL VARCHAR(255) NOT NULL,
    PLATE_NUMBER VARCHAR(255) NOT NULL,
    APPOINTMENT_DATE DATE NOT NULL,
    STATUS ENUM('pending', 'confirmed', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
    FOREIGN KEY (USER_ID) REFERENCES USERS(ID),
    FOREIGN KEY (SERVICE_ID) REFERENCES SERVICES(ID)
);`;

module.exports = {
    db,
    createUserTable,
    createServiceTable,
    createBookingTable
};