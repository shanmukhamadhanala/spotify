# Spotify MERN Project

This repository contains the Spotify backend currently under development.

## Development status

### Completed

- Express application and server entry point
- MongoDB connection configuration
- Mongoose Phase 1 database models and seed script
- Phase 2 JWT authentication
- Access-token authentication middleware
- Refresh-token rotation and logout
- Auth validation and login/register rate limits
- Phase 3 users module
- Profile and password updates
- Soft account deletion
- Public user profiles and public playlists
- Avatar multipart upload middleware
- Cloudinary avatar upload configuration helpers
- Phase 4 artist applications and admin approval flow
- Approved/public artist listings and artist content routes
- Artist owner/admin profile and image management
- Environment-variable startup guidance

### Not implemented yet

- Controller and service business logic for non-user modules
- Frontend
- Automated tests

## Repository structure

```text
spotify/
├── .env.example
├── .gitignore
├── README.md
└── backend/
    ├── .env
    ├── package.json
    ├── package-lock.json
    ├── scripts/
    │   └── seed.js
    └── src/
        ├── app.js
        ├── server.js
        ├── config/
        │   ├── db.js
        │   ├── env.js
        │   └── cloudinary.js
        ├── middleware/
        │   ├── asyncHandler.js
        │   ├── authenticate.js
        │   ├── authorize.js
        │   ├── errorHandler.js
        │   ├── notFound.js
        │   ├── upload.js
        │   └── validate.js
        ├── models/
        │   ├── index.js
        │   ├── User.js
        │   ├── Artist.js
        │   ├── Album.js
        │   ├── Track.js
        │   ├── Playlist.js
        │   └── Library.js
        ├── utils/
        │   └── AppError.js
        ├── routes/
        │   └── index.js
        └── modules/
            ├── auth/
            │   ├── auth.routes.js
            │   ├── auth.controller.js
            │   ├── auth.service.js
            │   └── tokens.js
            ├── users/
            ├── tracks/
            ├── albums/
            ├── artists/
            ├── playlists/
            ├── library/
            └── admin/
```

`backend/.env` is ignored by Git. It is the normal local environment file used when running from `backend/`.

## Database models

Implemented Mongoose models:

| Model | Purpose |
|---|---|
| `User` | Accounts, roles, profile, active state, avatar, and artist-profile relation |
| `Artist` | Artist metadata, genres, followers, verification, and user relation |
| `Album` | Album metadata and related artist/tracks |
| `Track` | Track metadata, audio, artist/album relations, and play count |
| `Playlist` | User-owned playlist and ordered track entries |
| `Library` | Per-user liked tracks, saved albums, followed artists, and history |

The `User` model includes `avatarPublicId` with `select: false`. Password and refresh-token fields are also excluded from normal queries.

Models use Mongoose timestamps and declared indexes for text, relation, ownership, and popularity queries. Passwords are not hashed by Mongoose hooks. Seed passwords are hashed with `bcryptjs`, and auth registration hashes passwords in the auth service.

The `Artist` model includes `status` (`pending`, `approved`, `rejected`), `rejectionReason`, and `imagePublicId` with `select: false`. Seeded artists remain approved.

## Authentication

The auth module implements:

- Registration with name, email, and password
- Login for active users
- Access and refresh JWT issuance
- SHA-256 hashing of refresh tokens before storage
- Refresh-token verification and rotation
- Logout that clears the stored refresh-token hash
- Protected `/api/auth/me`
- Register and login rate limits of 10 requests per 15 minutes per IP

Registered users are always assigned the `user` role; a client-supplied role is ignored.

| Method | Path | Access |
|---|---|---|
| `POST` | `/api/auth/register` | Public |
| `POST` | `/api/auth/login` | Public |
| `POST` | `/api/auth/refresh` | Public |
| `POST` | `/api/auth/logout` | Bearer access token |
| `GET` | `/api/auth/me` | Bearer access token |

Auth success responses use `{ success: true, data: ... }`. Auth errors use `{ success: false, error: ... }`.

## Users

Authenticated routes:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/users/me` | Current user profile |
| `PATCH` | `/api/users/me` | Update only the user's name |
| `PATCH` | `/api/users/me/password` | Change password |
| `PUT` | `/api/users/me/avatar` | Upload avatar (`multipart/form-data`, field `avatar`) |
| `DELETE` | `/api/users/me/avatar` | Remove avatar |
| `DELETE` | `/api/users/me` | Soft-delete account |

Public route:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/users/:id` | Public profile and public playlists |

The users module:

- Ignores protected or out-of-scope fields in profile updates
- Clears refresh-token state after password change
- Soft-deletes accounts by setting `isActive=false`
- Rejects inactive/deleted users through auth middleware
- Excludes password, refreshToken, and avatarPublicId from user responses
- Uses memory storage and a 2 MB limit for avatar uploads
- Allows only JPEG, PNG, and WebP avatars
- Returns `503` with `IMAGE_UPLOAD_NOT_CONFIGURED` when Cloudinary configuration is unavailable

Password change and account deletion are limited to 5 requests per 15 minutes per IP.

## Artists

The artists module provides public discovery and an admin approval workflow.

### Public routes

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/artists` | Approved artists with search/filter/pagination/sorting |
| `GET` | `/api/artists/:id` | Approved artist public profile |
| `GET` | `/api/artists/:id/albums` | Approved artist album page |
| `GET` | `/api/artists/:id/top-tracks` | Published top tracks for an approved artist |

### Authenticated and admin routes

| Method | Path | Access/Purpose |
|---|---|---|
| `POST` | `/api/artists/apply` | `user`; submit one artist application |
| `GET` | `/api/artists/me` | Caller's linked artist in any status |
| `PATCH` | `/api/artists/:id` | Artist owner or admin |
| `PUT` | `/api/artists/:id/image` | Artist owner or admin image upload |
| `DELETE` | `/api/artists/:id/image` | Artist owner or admin image removal |
| `POST` | `/api/artists` | Admin: create an approved artist |
| `GET` | `/api/artists/applications` | Admin: list applications |
| `PATCH` | `/api/artists/:id/approve` | Admin: approve pending application |
| `PATCH` | `/api/artists/:id/reject` | Admin: reject pending application |
| `DELETE` | `/api/artists/:id` | Admin: delete artist if there is no album or track |

Artist application behavior includes:

- Only `user` accounts without an artist profile may apply
- Pending applications are rejected as duplicates
- Public discovery and public artist GETs include only approved artists
- `/me` exposes a linked artist regardless of pending, approved, or rejected status
- Approving sets the linked user's role to `artist` and sets `artistProfile`
- Rejecting leaves the linked user's role unchanged and stores `rejectionReason`

Artist owner updates can change only name, bio, and genres. Admins may additionally set `isVerified`. Fields such as `followersCount`, `status`, `user`, and `imagePublicId` are not accepted as update controls.

Images use multipart field `image`, memory storage, a 2 MB limit, and JPEG/PNG/WebP validation. Artist images are uploaded to the `spotify/artists` Cloudinary folder with 600x600 crop-fill.

## API route skeleton

All routes are mounted under `/api`.

### Authentication

```text
POST /api/auth/register
POST /api/auth/login
POST /api/auth/refresh
POST /api/auth/logout
GET  /api/auth/me
```

### Users

```text
GET    /api/users/me
PATCH  /api/users/me
PATCH  /api/users/me/password
PUT    /api/users/me/avatar
DELETE /api/users/me/avatar
DELETE /api/users/me
GET    /api/users/:id
```

### Tracks

```text
GET    /api/tracks
GET    /api/tracks/:trackId
POST   /api/tracks
PATCH  /api/tracks/:trackId
DELETE /api/tracks/:trackId
```

### Albums

```text
GET /api/albums
GET /api/albums/:albumId
GET /api/albums/:albumId/tracks
```

### Artists

```text
GET    /api/artists
POST   /api/artists/apply
GET    /api/artists/me
GET    /api/artists/applications
POST   /api/artists
GET    /api/artists/:id
GET    /api/artists/:id/albums
GET    /api/artists/:id/top-tracks
PATCH  /api/artists/:id
PUT    /api/artists/:id/image
DELETE /api/artists/:id/image
PATCH  /api/artists/:id/approve
PATCH  /api/artists/:id/reject
DELETE /api/artists/:id
```

### Playlists

```text
GET    /api/playlists
GET    /api/playlists/:playlistId
POST   /api/playlists
PATCH  /api/playlists/:playlistId
DELETE /api/playlists/:playlistId
POST   /api/playlists/:playlistId/tracks
DELETE /api/playlists/:playlistId/tracks/:trackId
```

### Library

```text
GET    /api/library
POST   /api/library/tracks/:trackId
DELETE /api/library/tracks/:trackId
POST   /api/library/albums/:albumId
DELETE /api/library/albums/:albumId
```

### Admin

```text
GET   /api/admin/users
PATCH /api/admin/users/:userId/roles
```

## Middleware

- JWT Bearer authentication
- Role authorization
- Request validation
- Async error forwarding
- Consistent JSON error handling
- 404 handling
- Multipart avatar and artist-image upload handling
- Helmet, CORS, request parsing, and API rate limiting

## Setup

1. Create a local backend environment file:

   ```powershell
   cd backend
   Copy-Item ../.env.example .env
   ```

2. Edit `backend/.env` and configure MongoDB and JWT variables:

   ```text
   PORT=5000
   CLIENT_ORIGIN=http://localhost:5173
   MONGODB_URI=mongodb://127.0.0.1:27017/spotify
   JWT_ACCESS_SECRET=replace-with-a-long-random-access-secret
   JWT_ACCESS_EXPIRES=15m
   JWT_REFRESH_SECRET=replace-with-a-different-long-random-refresh-secret
   JWT_REFRESH_EXPIRES=7d
   CLOUDINARY_CLOUD_NAME=
   CLOUDINARY_API_KEY=
   CLOUDINARY_API_SECRET=
   ```

   Access and refresh secrets must be different or startup fails.

   Generate a local JWT secret:

   ```powershell
   python -c "import secrets; print(secrets.token_hex(64))"
   ```

   Run it twice and use separate values.

3. Install dependencies:

   ```powershell
   cd backend
   npm install
   ```

4. Seed the database:

   ```powershell
   npm run seed
   ```

   The seed script refuses to run in `NODE_ENV=production`.

5. Start the backend:

   ```powershell
   npm run dev
   ```

The environment loader checks `backend/.env` first and can also load a repository-root `.env`.

## Running and port conflicts

Run only one watch server for the backend. If port 5000 is already occupied:

- Stop the existing Spotify backend watch process or terminal.
- Do not start a second backend with the same port.
- To use another port, set `PORT` in `backend/.env`, for example `PORT=5001`, and restart.
- Only stop a Node process if you have confirmed it belongs to this project's stale backend; on Windows, `Get-NetTCPConnection -LocalPort 5000 -State Listen` identifies the owning PID.

An `EADDRINUSE` error means another process is already listening on the configured port.

## Seed data

The seed script resets and recreates:

- 1 admin user
- 2 normal users
- 1 artist-role user
- 3 artists
- 4 albums
- 12 tracks
- 2 playlists
- A library document for every user

Test password: `Password123!`

Seeded accounts include:

```text
admin@spotify.test
alex@spotify.test
jamie@spotify.test
artist@spotify.test
```

## Verification

### Database

Two seed runs produced:

```text
users: 4
artists: 3
albums: 4
tracks: 12
playlists: 2
libraries: 4
```

Database checks found no missing track artist/album references and no empty album tracks arrays.

### Authentication

- Register: `201`
- Duplicate register: `409`
- Seed admin login: `200`
- Wrong password: `401`
- `/api/auth/me` without token: `401`
- `/api/auth/me` with token: `200`
- Refresh rotation and old-token rejection: passed
- Logout and post-logout refresh: passed

### Users

- Profile read and name-only update: passed
- Protected fields sent during profile update were ignored
- Wrong current password: `401`
- Successful password change: `200`
- Old refresh token after password change: `401`
- Login with the new password: `200`
- Public profile and public playlists: `200`
- Invalid public ID: `404`
- Missing public ID: `404`
- Wrong soft-delete password: `401`
- Correct soft-delete password: `200`
- Login and access with deleted account: `401`
- Invalid avatar type: `400`
- Avatar over 2 MB: `400`
- Avatar upload with missing Cloudinary credentials: `503 IMAGE_UPLOAD_NOT_CONFIGURED`

Cloudinary avatar success was not verified when credentials were unavailable.

### Artists

- Public artist list/search: `200`
- Public artist profile, albums, and top tracks: `200`
- Invalid/missing public artist ID: `404`
- Normal-user application: `201`
- Duplicate pending application: `409`
- Normal-user applications access: `403`
- Pending artist `/me`: `200`
- Admin applications: `200`
- Admin approval: `200`
- Approved applicant role became `artist`
- Rejected application: `200`
- Rejected applicant role remained `user`
- Rejected artist public list result: `200` with no items
- Rejected artist public GET: `404`
- Rejected artist `/me`: `200`, including `rejectionReason`
- Artist owner edit: `200`
- Protected fields sent during owner edit remained unchanged
- Cross-owner artist edit: `403`
- Normal-user artist edit: `403`
- Artist edit without token: `401`
- Admin edit and `isVerified=true`: `200`
- Admin create linked to an active normal user: `201`
- Linked user's role became `artist` and `artistProfile` was set
- Linking an admin or already-linked user: `409`
- Delete artist with albums/tracks: `409`
- Delete fresh linked artist: `200`
- Fresh deletion reset linked role to `user`
- Fresh artist ID was removed from `Library.followedArtists`
- Artist `.txt` upload: `400`
- Artist over-2-MB upload: `400`
- Valid artist PNG: `200`
- Valid users avatar PNG: `200`

Cloudinary was configured during the valid-image retest, and valid PNG uploads succeeded for both artist and user avatar routes.
