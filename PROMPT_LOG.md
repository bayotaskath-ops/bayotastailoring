# Prompt Log

This file records meaningful coding-agent prompts used during the development of Bayota's Tailoring Shop Management System (TSMS).

Each entry includes the date, prompt summary, outcome, files affected, and verification performed.

## Template

| Date | Prompt summary | Outcome | Files affected | Verification |
|---|---|---|---|---|

## Entries

| Date | Prompt summary | Outcome | Files affected | Verification |
|---|---|---|---|---|
| 2026-12-20 | Prepare repository plan and lab deliverables | Initial project plan, ERD, sample data, and API test placeholder prepared | `docs/plan.md`, `docs/ERD.md`, `docs/sample-data.json`, `PROMPT_LOG.md`, `api.http` | Manual documentation review |
| 2026-12-23 | Review the existing TSMS application | Reviewed the existing frontend structure and identified its functionality and local data-storage approach | `client/` | Source-code inspection |
| 2026-12-23 | Review the capstone requirements and implementation plan | Compared the proposed project scope with the instructor's requirements and identified items requiring clarification | `capstone/README.md`, `capstone/docs/plan.md` | Manual review against lab requirements |
| 2026-12-23 | Review the capstone project documentation | Reviewed the implementation plan, ERD, and sample data for consistency | `capstone/docs/plan.md`, `capstone/docs/ERD.md`, `capstone/docs/sample-data.json` | Manual cross-check of database entities, relationships, and sample records |
| 2026-12-23 | Inspect the Git repository configuration | Checked the repository root and confirmed that the TSMS project has its own Git repository | Git metadata | Checked Git repository root |
| 2026-12-23 | Review Copilot project instructions | Established project boundaries to protect the existing frontend and keep new capstone implementation isolated | `.github/copilot-instructions.md` | Reviewed project instructions |
| 2026-12-23 | Review repository security and Git ignore rules | Checked that environment files, credentials, dependencies, and build outputs are excluded from Git tracking | `.gitignore` | Reviewed ignore rules and checked for potentially sensitive files |
| 2026-12-23 | Prepare the repository for GitHub publishing | Reviewed repository configuration and prepared the project for publishing | Git configuration and repository files | GitHub authentication completed and push succeeded |
| 2026-12-23 | Scaffold the isolated capstone React client and Express server | Created the initial React client and Express server foundations without replacing the existing frontend | `capstone/client/`, `capstone/server/` | Reviewed project structure and installed dependencies |
| 2026-12-23 | Create an Express server health-check endpoint | Added a basic endpoint to verify that the Express server starts and responds | `capstone/server/src/index.js` | Started server and checked `http://localhost:3000/api/health`; received a successful JSON response |
| 2026-12-23 | Prepare the initial React client application | Created the initial React application entry point and application component | `capstone/client/src/main.jsx`, `capstone/client/src/App.jsx` | Started the Vite development server |
| 2026-12-23 | Fix the blank React client page | Added the required React imports to resolve the initial rendering problem | `capstone/client/src/main.jsx`, `capstone/client/src/App.jsx` | Opened the application in the browser and confirmed that the heading appeared |

## Notes

- Prompt summaries are written in brief form and do not necessarily reproduce the original coding-agent prompts word for word.
- Record meaningful coding-agent prompts, not every terminal command or ordinary conversation.
- Update the files-affected column whenever additional implementation work is completed.
- Verification must describe checks that were actually performed.
- Do not claim that planned features have been implemented or tested.
- Continue adding entries as development progresses.

## Current Project Status

The initial capstone React client and Express server foundations have been created and tested locally.

The following implementation tasks remain:

- Supabase database setup and integration.
- Database migrations and fictional seed data.
- Approved API endpoints and validation.
- Order search functionality.
- AI-assisted garment category suggestions.
- Frontend integration with the backend.
- API testing and documentation.
- Production deployment to Vercel.
- Final project demonstration and submission.
