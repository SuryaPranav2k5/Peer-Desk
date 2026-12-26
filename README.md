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

## AI Development Notes

- **Scaffolding & Architecture**: Used AI assistance to scaffold the Express + Mongoose folder structure, Zod validation middleware, and React + Recharts frontend pages; verified all API routes by running the Jest + Supertest suite against an in-memory MongoDB instance.
- **Test Coverage**: Implemented 7 integration test suites in `server/tests/api.test.js` covering registration/duplicate email (`409`), login/bad password (`401`), JWT protection (`401`), public & private pod flows (invite codes, pending owner approval, code rotation, leave pod), resource validation failures (`400` including `javascript:` URL rejection), `$text` + partial-word search, comments, and analytics aggregation.

## Known Limitations & Next Steps

- **File Uploads**: `file` resources currently store a URL reference rather than binary file uploads (e.g., S3/Cloudinary) to keep the deployment footprint zero-dependency.
- **In-Memory Dev Fallback**: When `USE_MEMORY_DB=true` and `MONGODB_URI` is empty, data resets when the server restarts; connect a MongoDB Atlas URI for persistent storage.
- **Real-time Updates**: Comments and resources refresh on action/navigation rather than over WebSockets.
