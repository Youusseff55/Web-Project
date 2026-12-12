# AutoCare Service Center — Backend REST API



A full-stack automotive maintenance and repair booking REST API built with Node.js, Express, and MySQL. The backend supports role-based access control (Customer, Mechanic, and Admin), real-time slot availability checks, mechanic scheduling, soft deletes, and HTTP-only JWT cookie authentication.



---



## Key Features



- Authentication & Role-Based Access Control (RBAC): Secure user registration and login using bcrypt password hashing and httpOnly JWT cookies across three roles (user, mechanic, admin).

- Service Catalog Management: Public browsing of active workshop services (priced in EGP), cookie-based tracking of the user's last viewed service, and admin CRUD operations.

- Smart Appointment Booking: Validates service operating days (Sun–Sat), checks open workshop time slots (09:00, 11:00, 13:00, 15:00, 17:00), prevents double-booking, and lets customers cancel Pending or Confirmed appointments.

- Mechanic Dispatch & Workflow: Admins can create mechanic accounts, filter available mechanics by date and time slot, and assign mechanics to bookings. Mechanics can view assigned jobs and update statuses (In Progress -> Completed).

- Data Integrity via Soft Deletes: Uses an IS_ACTIVE flag across USERS, MECHANICS, and SERVICES so historical booking records remain intact when accounts or services are deactivated.



---



## Project Architecture (MVC)



AutoCare-Backend/

├── controllers/          # Business logic & SQL query handlers

│   ├── authController.js

│   ├── bookingController.js

│   ├── mechanicController.js

│   ├── serviceController.js

│   └── userController.js

├── middlewares/          # JWT verification & role authorization guards

├── routes/               # Express route definitions

├── utils/                # Input sanitizers, validators & token helpers

├── db.js                 # MySQL connection pool configuration

├── index.js              # Express app & middleware configuration

├── server.js             # Application entry point

├── .env                  # Environment variables (excluded from Git)

├── .gitignore

└── README.md



---



## Database Schema (autocare_db)



1. USERS

   - Key Columns: ID, USERNAME, EMAIL, PASSWORD, ROLE, IS_ACTIVE

   - Purpose: Stores all accounts (user, mechanic, admin) and hashed passwords.



2. MECHANICS

   - Key Columns: ID, USER_ID, PHONE, EXPERIENCE_YEARS, IS_ACTIVE

   - Purpose: Stores workshop mechanic profiles linked to USERS.



3. SERVICES

   - Key Columns: ID, SERVICE_NAME, CATEGORY, PRICE, DURATION_HOURS, AVAILABLE_DAYS, IS_ACTIVE

   - Purpose: Stores maintenance services, EGP pricing, durations, and weekly schedules.



4. BOOKINGS

   - Key Columns: ID, USER_ID, SERVICE_ID, MECHANIC_ID, CAR_MODEL, PLATE_NUMBER, APPOINTMENT_DATE, TIME_SLOT, STATUS

   - Purpose: Tracks customer bookings (Pending, Confirmed, In Progress, Completed, Cancelled).



---



## Getting Started



### 1. Prerequisites

- Node.js (v18+ recommended)

- MySQL Server & MySQL Workbench



### 2. Installation

git clone <YOUR_BACKEND_REPO_URL>

cd <YOUR_BACKEND_FOLDER>

npm install



### 3. Environment Variables

Create a .env file in the root directory:

PORT=5000

DB_HOST=localhost

DB_USER=root

DB_PASSWORD=your_mysql_password

DB_NAME=autocare_db

JWT_SECRET=your_super_secret_jwt_key

CLIENT_URL=http://localhost:5500



### 4. Run the Server

node server.js

The API runs at http://localhost:5000 and accepts credentialed requests from the frontend at http://localhost:5500.



---



## Security & Middleware



- Password Hashing: Passwords require 8+ characters (uppercase, lowercase, number, and symbol) and are hashed with bcrypt before storage.

- HTTP-Only Cookies: JWT tokens are stored in httpOnly cookies to prevent XSS token theft.

- CORS & Rate Limiting: Configured with cors (credentials: true) and express-rate-limit to protect endpoints from brute-force and abuse.

- Parameterized SQL Queries: All MySQL queries use ? placeholders to prevent SQL injection.



---



## REST API Endpoints



### Authentication (/auth)

- POST /auth/register (Public) — Register a new customer account and issue JWT cookie

- POST /auth/login (Public) — Authenticate user credentials and issue JWT cookie

- GET /auth/me (Authenticated) — Return current logged-in user profile and role

- POST /auth/logout (Authenticated) — Clear authentication cookie



### Services (/services)

- GET /services (Public) — Retrieve all active workshop services

- GET /services/last-viewed (Public) — Retrieve the user's most recently viewed service from cookies

- GET /services/:id (Public) — Get details for a specific service and save to lastViewedService cookie

- POST /services (Admin) — Create a new service

- PUT /services/:id (Admin) — Update service price and available days

- DELETE /services/:id (Admin) — Soft-delete a service (IS_ACTIVE = FALSE)



### Bookings (/bookings)

- GET /bookings/available-slots (Public) — Get available time slots for a service_id and date

- POST /bookings (Authenticated) — Create a new car service booking

- GET /bookings/my-bookings (Authenticated) — List all bookings for the logged-in customer

- PUT /bookings/:id/cancel (Authenticated) — Cancel a Pending or Confirmed booking

- GET /bookings (Admin) — List all bookings across all customers

- PUT /bookings/:id/assign (Admin) — Assign a mechanic to a booking and set status to Confirmed

- GET /bookings/mechanic/my-jobs (Mechanic) — List all bookings assigned to the logged-in mechanic

- PUT /bookings/:id/status (Mechanic) — Update assigned job status (In Progress or Completed)



### Mechanics (/mechanics)

- GET /mechanics (Admin) — List all active mechanics

- GET /mechanics/available (Admin) — Filter mechanics free at a specific date and time_slot

- POST /mechanics (Admin) — Create a new mechanic user account and linked mechanic profile

- DELETE /mechanics/:id (Admin) — Soft-delete a mechanic



### Users (/users)

- GET /users (Admin) — List all active registered users

- GET /users/:id (Owner / Admin) — Retrieve a specific user profile

- PUT /users/:id (Owner / Admin) — Update user profile (self) or user role (user / admin)

- DELETE /users/:id (Admin) — Soft-delete a user account