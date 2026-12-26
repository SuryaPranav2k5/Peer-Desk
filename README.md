# PeerDesk

A lightweight MERN study-pod resource & Q&A hub where project teams share notes, links, and file references, tag and full-text search them, discuss them inline, and view pod activity analytics.

**Live Demo**: https://peer-desk-ten.vercel.app *(first request may take ~30–50s while the free Render backend wakes up)*

## Features

- **JWT Authentication & Rate Limiting**: Register, login, and session persistence via `bcryptjs` password hashing and Bearer JWT tokens (`/api/auth/*`), protected with `express-rate-limit`.
- **Public & Private Study Pods**:
  - **Public pods**: Discoverable by all users and open to join immediately.
  - **Private pods**: Hidden from public discovery, protected by an 8-character invite code (`InvitePopover` with one-click copy, invite message copy, and owner code rotation), and require **pod owner approval** (`Accept` / `Reject` pending requests) before access is granted.
  - **Member visibility & management**: Inspect pod members and owner in `MembersPopover`, leave a pod as a member, or delete a pod as the owner.
- **Tagged Resources & Search**: Share notes, links, or `http(s)` file URLs with normalized lowercase tags, edit/delete resources (uploader or pod owner), and search across titles, note content, and tags using a native MongoDB `$text` index with a safe partial-word `$regex` fallback (`GET /api/resources?podId=&q=&tag=`).
- **Inline Discussions**: Post and delete comments on any resource within your pods (author or pod owner moderation) (`/api/resources/:id/comments`).
- **Pod Analytics Dashboard**: MongoDB aggregation pipelines compute resources per tag, resources by type, and daily activity trends, visualized with Recharts (`GET /api/analytics/pod/:id`).
- **Validation & Centralized Error Handling**: Zod request validation (including `http(s)` URL validation) with consistent `400`/`401`/`403`/`404`/`409`/`500` JSON responses.

## Tech Stack

- **Frontend**: React 19, Vite, React Router, Recharts, Lucide Icons, Custom CSS (CSS variables in `client/src/index.css`)
- **Backend**: Node.js, Express, Mongoose, Zod, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, `express-rate-limit`
- **Database**: MongoDB (supports `MONGODB_URI` for Atlas/local MongoDB, with automatic `mongodb-memory-server` fallback for local dev/testing)
- **Testing**: Jest + Supertest + `mongodb-memory-server`

## Architecture

```
+-------------------+        HTTP / JSON (JWT)        +---------------------+        Mongoose        +-------------------+
|   React Client    |  ---------------------------->  |   Express API       |  ------------------>   |     MongoDB       |
|  (Vite + Recharts)|  <----------------------------  | (Auth, Pods, Search,|  <------------------   | (Text Index +     |
|  localhost:5173   |     /api proxy in dev           |  Comments, Aggreg.) |     Aggregation        |  Collections)     |
+-------------------+                                 +---------------------+                        +-------------------+
```

## Setup & Installation

1. **Install all dependencies** (from the repo root — `postinstall` automatically installs `server/` and `client/`):
   ```bash
   npm install
   ```

2. **Configure environment variables** (optional for local dev):
   Copy `server/.env.example` to `server/.env`:
   ```env
   PORT=5000
   MONGODB_URI=
   JWT_SECRET=dev-secret-change-in-production
   JWT_EXPIRES_IN=7d
   USE_MEMORY_DB=true
   ```
   - To use MongoDB Atlas or a local `mongod` instance, set `MONGODB_URI` and set `USE_MEMORY_DB=false`.
   - Leave `MONGODB_URI` empty with `USE_MEMORY_DB=true` (or omit `server/.env` in dev) to run against an automatic in-memory MongoDB instance.

## Run Instructions

1. **Start both backend and frontend together** (from the repo root):
   ```bash
   npm install
   npm start
   ```
   - Backend API listens on `http://localhost:5000` (health check: `GET /api/health`).
   - Frontend dev server listens on `http://localhost:5173` and proxies `/api` to `http://localhost:5000`.

2. **Or run them separately**:
   - Backend: `cd server && npm run dev`
   - Frontend: `cd client && npm run dev`

3. **Run automated API tests**:
   ```bash
   npm test
   ```

## Screenshots

### Study Pods Dashboard
![Study Pods Dashboard](docs/screenshots/dashboard.png)

### Pod View (Visibility, Members & Search)
![Pod View](docs/screenshots/pod-view.png)

### Share a Resource (Note, Link, or File URL)
![Share a Resource](docs/screenshots/add-resource.png)

### Pod Analytics Tab
![Pod Analytics Tab](docs/screenshots/analytics.png)

## AI Development Notes (Code0)

Used **Code0** with multiple models across backend, frontend, testing, and deployment tasks, verifying every change locally and in production:

1. **Backend API & Mongoose Schema Scaffolding**
   - *Asked*: Scaffold the Express + Mongoose folder structure (`User`, `Pod`, `Resource` with `$text` index, `Comment`), bcrypt/JWT auth, Zod validation, and centralized error handling.
   - *Output*: Generated `server/src/models/*`, `server/src/routes/*`, `server/src/middleware/*`, and `server/src/config/db.js` with an automatic `mongodb-memory-server` fallback.
   - *Verified & Kept*: Verified route status codes (`400`/`401`/`403`/`404`/`409`) by running `npm test` against `mongodb-memory-server` and kept the Zod-only validation approach (removing any need for `express-validator`).

2. **React Frontend & Recharts Analytics Dashboard**
   - *Asked*: Build the React 19 + Vite frontend pages (`AuthPage`, `DashboardPage`, `PodPage`, `ResourceDetailPage`, `AnalyticsTab`) connected to the Express API.
   - *Output*: Created the page components, `AuthContext`, `api.js` client, and Recharts visualizations (`BarChart`, `PieChart`, `AreaChart`) fed by `GET /api/analytics/pod/:id`.
   - *Verified & Changed*: Ran the app locally with `npm start`, inspected the UI across flows, and refined the pod header, `MembersPopover`, `InvitePopover`, and `InviteCodePill` so pod ownership, member lists, and private invite codes are self-explanatory.

3. **Private Pod Invite & Owner-Approval Workflow**
   - *Asked*: Support both public and private pods where private pods require an invite code and explicit owner approval before granting access.
   - *Output*: Added `visibility`, `inviteCode`, `pendingMembers`, `POST /api/pods/join-by-code` (`202` pending), and owner-only `accept`/`reject` + `rotate-invite` endpoints.
   - *Verified & Changed*: Tested `403` enforcement for non-members and non-owners in `server/tests/api.test.js`, and added `409` responses when a user is already a member or already has a pending request.

4. **Security & Edge-Case Hardening**
   - *Asked*: Audit edge cases across search, URL handling, auth abuse, and delete permissions.
   - *Output*: Added `http(s)` URL validation in `resources.js` (rejecting `javascript:` URLs), `express-rate-limit` on `/api/auth`, a regex-escaped partial-word fallback after `$text` search, and `403` checks on resource/comment deletion.
   - *Verified & Kept*: Added negative integration tests in `server/tests/api.test.js` (`7/7` passing) confirming unauthorized pod members receive `403` on resource/comment deletion.

5. **Deployment & Fresh-Clone Packaging**
   - *Asked*: Prepare the repository for MongoDB Atlas, Render (backend), and Vercel (frontend), and resolve Render's missing `build` script error.
   - *Output*: Added `client/vercel.json` for SPA rewrites, a `build` script in `server/package.json`, and a root `postinstall` script in `package.json` so `npm install && npm start` installs `server/` and `client/`.
   - *Verified & Kept*: Verified the live deployment end-to-end at `https://peer-desk-ten.vercel.app` (registration returning `201` from Render and loading the dashboard).

## Known Limitations & Next Steps

- **File Uploads**: `file` resources currently store a URL reference rather than binary file uploads (e.g., S3/Cloudinary) to keep the deployment footprint zero-dependency.
- **In-Memory Dev Fallback**: When `USE_MEMORY_DB=true` and `MONGODB_URI` is empty, data resets when the server restarts; connect a MongoDB Atlas URI for persistent storage.
- **Real-time Updates**: Comments and resources refresh on action/navigation rather than over WebSockets.
