# Bayota's Tailoring Shop Management System (TSMS)

## Project Overview

Bayota's Tailoring Shop Management System (TSMS) is a digital system designed to help a small tailoring business organize customer records, body measurements, clothing orders, and order information.

The project includes an existing React/Vite frontend and a separate capstone MVP being developed using React, Express, and Supabase.

The capstone implementation is kept separate from the existing frontend to preserve the original application.

## Sustainable Development Goal (SDG)

This project supports **United Nations Sustainable Development Goal 8: Decent Work and Economic Growth**.

### Community Problem

Small tailoring businesses, including Bayota's Tailoring Shop, often rely on handwritten notebooks to record customer information, body measurements, clothing orders, prices, and pickup dates.

Managing these records manually can make it difficult to retrieve previous customer measurements, organize orders, monitor order progress, and maintain accurate business records.

### Proposed Solution

The TSMS capstone aims to provide a centralized digital system that helps the tailoring shop:

- Organize customer information.
- Save and reuse customer measurement profiles.
- Record and manage clothing orders.
- Search for existing orders.
- Use an AI-assisted feature to suggest clothing categories based on garment descriptions.

The goal is to improve recordkeeping, organization, and productivity in a small tailoring business.

## Repository Structure

```text
bayotastailoring/
│
├── client/                  # Existing React/Vite application
│
├── capstone/
│   ├── client/              # Capstone React application
│   │   ├── src/
│   │   ├── index.html
│   │   └── package.json
│   │
│   ├── server/              # Capstone Express backend
│   │   ├── src/
│   │   │   └── index.js
│   │   └── package.json
│   │
│   ├── docs/
│   │   ├── plan.md
│   │   ├── ERD.md
│   │   └── sample-data.json
│   │
│   └── README.md
│
├── docs/                    # Repository planning documents
├── database/                # Database-related files, if present
├── api.http                 # API requests and test results
├── PROMPT_LOG.md            # Coding-agent prompt history
├── .gitignore
└── README.md
```

## Technology Stack

The capstone MVP is being developed with:

- **Frontend:** React and Vite
- **Backend:** Node.js and Express
- **Database:** Supabase (PostgreSQL)
- **AI Feature:** Server-side AI-assisted garment category suggestions
- **Version Control:** Git and GitHub
- **Deployment:** Vercel

## Current Development Status

The project is under development.

### Existing Application

The existing React/Vite frontend is maintained inside the root `client/` directory. It uses browser `localStorage` for its existing data.

### Capstone MVP

The separate capstone foundations have been scaffolded:

- React client created.
- Express server created.
- Client and server dependencies installed.
- Express health-check endpoint created and tested locally.
- Copilot project instructions added.
- Environment-file exclusion configured in `.gitignore`.

The Supabase database, application API endpoints, live database integration, AI functionality, and production deployment are still pending implementation and testing.

**Important:** The existing frontend and the capstone MVP are separate applications. Do not assume that features in the existing frontend are already implemented in the capstone.

## Running the Existing Application

### Requirements

- Node.js
- npm

### Installation and Development

From the repository root:

```powershell
cd client
npm install
npm run dev
```

Open the local URL displayed by Vite in your browser.

### Available Scripts

- `npm run dev` — Start the development server.
- `npm run build` — Create a production build.
- `npm run lint` — Run the configured lint check.
- `npm run preview` — Preview the production build.

## Running the Capstone MVP

The capstone client and server run separately.

### 1. Start the Express Server

Open a terminal:

```powershell
cd capstone/server
npm install
npm run dev
```

The development server currently uses port `3000` by default.

Test the health endpoint in your browser:

```text
http://localhost:3000/api/health
```

The server should return a JSON response indicating that it is running.

### 2. Start the React Client

Open another terminal:

```powershell
cd capstone/client
npm install
npm run dev
```

Open the local URL displayed by Vite in your browser.

## Capstone MVP Scope

The approved capstone design is intentionally kept small.

### Database Tables

The application is planned to use exactly three application tables:

1. `customers` — Stores customer information and measurement profiles.
2. `orders` — Stores customer orders and order details.
3. `order_items` — Stores garments included in each order and their measurement snapshots.

### API Routes

The approved API route patterns are:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/orders` | Retrieve and search orders |
| GET | `/api/orders/:id` | Retrieve a specific order |
| POST | `/api/orders` | Create an order or request a category suggestion |
| PUT | `/api/orders/:id` | Update an existing order |

### AI Feature

The planned AI-assisted feature suggests a garment category based on the customer's garment description.

The suggestion must be reviewed by the user before being accepted. AI credentials must remain on the server and must never be exposed in the frontend.

See `capstone/docs/plan.md` for the approved implementation scope.

## Planning and Documentation

The following documents support the project:

- `capstone/docs/plan.md` — Approved implementation plan and requirements.
- `capstone/docs/ERD.md` — Entity Relationship Diagram and database structure.
- `capstone/docs/sample-data.json` — Fictional sample records.
- `capstone/README.md` — Capstone-specific instructions.
- `PROMPT_LOG.md` — Record of coding-agent prompts and implementation work.
- `api.http` — HTTP requests and API testing results.

## Deployment

The intended production deployment platform for the capstone MVP is **Vercel**.

Deployment will be completed after the frontend, backend, database, and AI functionality have been implemented and tested.

### Deployment Preparation

1. Push the latest approved project changes to the public GitHub repository.
2. Open [Vercel](https://vercel.com/) and sign in.
3. Import the GitHub repository.
4. Configure the frontend build settings and production environment variables.
5. Configure the backend using a Vercel-compatible deployment setup or a separately hosted backend.
6. Configure the production API URL and Supabase connection.
7. Deploy the application.
8. Test the live application and its API endpoints.
9. Add the working Vercel URL to this README after deployment.

**Deployment status:** Not yet deployed. The final production configuration will be documented after the capstone implementation is complete.

## Security and Privacy

This project follows basic security and privacy practices.

- Use fictional customer information and measurements in development and demonstrations.
- Do not commit real customer information.
- Never commit `.env` files or API keys.
- Keep Supabase credentials and AI API keys on the server.
- Do not expose service-role keys or private credentials in frontend code.
- Use `.env.example` files to document environment variable names without including secret values.
- Keep `.env` files excluded through `.gitignore`.

The project should follow the principles of the Philippine Data Privacy Act of 2012 (Republic Act No. 10173).

## Repository

**GitHub:** [Bayotas Tailoring Management System](https://github.com/bayotaskath-ops/bayotastailoring)

**Live Application:** To be added after successful Vercel deployment.

## Project Goal

The goal of this capstone is to develop a practical, secure, and user-friendly management system that helps Bayota's Tailoring Shop improve its customer recordkeeping and order management through digital technology.
