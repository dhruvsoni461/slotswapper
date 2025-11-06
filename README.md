# SlotSwapper

A peer-to-peer time-slot scheduling application where users can swap their busy time slots with other users.

## Features

- **User Authentication**: Sign up and log in with JWT token-based authentication
- **Calendar Management**: Create, update, and delete events. Mark events as swappable
- **Marketplace**: Browse available swappable slots from other users
- **Swap Requests**: Request swaps and respond to incoming swap requests
- **Real-time Updates**: Dynamic state management with automatic refresh

## Technology Stack

- **Frontend**: React + TypeScript + Vite
- **Backend**: Node.js + Express + TypeScript
- **Database**: SQLite (using better-sqlite3)

## Setup Instructions

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Install all dependencies:
```bash
npm run install:all
```

Or manually:
```bash
npm install
cd backend && npm install
cd ../frontend && npm install
```

2. Set up environment variables:
```bash
cd backend
cp .env.example .env
```

Edit `.env` and set your `JWT_SECRET` (or use the default for development).

### Running the Application

1. Start the backend server:
```bash
npm run dev:backend
```

The backend will run on `http://localhost:3001`

2. In a new terminal, start the frontend:
```bash
npm run dev:frontend
```

The frontend will run on `http://localhost:3000`

### Building for Production

Backend:
```bash
cd backend
npm run build
npm start
```

Frontend:
```bash
cd frontend
npm run build
```

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Sign up
- `POST /api/auth/login` - Log in

### Events
- `GET /api/events` - Get all user's events
- `GET /api/events/:id` - Get a single event
- `POST /api/events` - Create a new event
- `PUT /api/events/:id` - Update an event
- `DELETE /api/events/:id` - Delete an event

### Swaps
- `GET /api/swappable-slots` - Get all swappable slots from other users
- `POST /api/swap-request` - Create a swap request
- `GET /api/swap-requests` - Get incoming and outgoing swap requests
- `POST /api/swap-response/:requestId` - Accept or reject a swap request

All endpoints except `/api/auth/*` require authentication via Bearer token.

## Project Structure

```
codevita/
├── backend/
│   ├── src/
│   │   ├── index.ts          # Main server file
│   │   ├── database.ts        # Database setup and models
│   │   ├── middleware/
│   │   │   └── auth.ts        # JWT authentication middleware
│   │   └── routes/
│   │       ├── auth.ts        # Authentication routes
│   │       ├── events.ts      # Event CRUD routes
│   │       └── swaps.ts       # Swap logic routes
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── pages/            # Page components
│   │   ├── components/       # Reusable components
│   │   ├── contexts/         # React contexts (Auth)
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

## Usage

1. **Sign Up**: Create a new account
2. **Create Events**: Add events to your calendar with title, start time, and end time
3. **Make Swappable**: Click "Make Swappable" on any BUSY event to make it available for swapping
4. **Browse Marketplace**: Visit the Marketplace to see swappable slots from other users
5. **Request Swap**: Click "Request Swap" on a slot and select one of your swappable slots to offer
6. **Respond to Requests**: Go to Requests page to accept or reject incoming swap requests
7. **View Status**: Check your outgoing requests to see their status (Pending/Accepted/Rejected)

## Notes

- The database file (`slotswapper.db`) will be created automatically in the backend directory
- JWT tokens expire after 7 days
- When a swap is accepted, the ownership of both slots is exchanged and their status is set to BUSY
- When a swap is rejected, both slots return to SWAPPABLE status

