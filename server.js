const{app} = require('./index.js');
const{
    db,
    createUserTable,
    createServiceTable,
    createBookingTable,
    createMechanicTable
} = require('./db.js');


const dotenv = require('dotenv');
dotenv.config();

async function startServer() {
    try {
        await db.query(createUserTable);
        console.log('User table ready');

        await db.query(createMechanicTable);
        console.log('Mechanic table ready');

        await db.query(createServiceTable);
        console.log('Service table ready');

        await db.query(createBookingTable);
        console.log('Booking table ready');

        app.listen(process.env.PORT, process.env.HOSTNAME, () => {
            console.log(`Server running at http://${process.env.HOSTNAME}:${process.env.PORT}`);
    } );
    } catch(error){
        console.error('Database connection failed:', error);
        process.exitcode = 1;
        await db.end();
    }
}

startServer();