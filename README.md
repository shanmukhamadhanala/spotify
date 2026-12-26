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
- Phase 5 album drafts, publishing, ownership, and cover management
- Phase 6 track drafts, Cloudinary audio/covers, publishing, visibility, moves, play counting, and cleanup
- Phase 7 playlist CRUD, privacy, track visibility, reorder, covers, ownership, limits, and cleanup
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
        │   ├── optionalAuthenticate.js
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

`backend/.env` is ignored by Git. It is the normal local environment file used when running from `backend/`. `backend/test-audio.mp3` is also ignored and is intended only as local test media.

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

The `Album` model includes `description`, `isPublished`, and `coverPublicId` with `select: false`. Seeded albums remain published. Albums created through artist/admin APIs start as drafts.

The `Track` model includes `trackNumber`, `coverPublicId`, and `audioPublicId` with `select: false`. Audio public IDs are excluded from normal track responses.

The `Playlist` model includes `coverPublicId` with `select: false` and a text index on `name`. It stores ordered track entries and prevents duplicate track entries through the add operation.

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

## Albums

Albums support public discovery plus owner/admin draft management.

### Public routes

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/albums` | Published albums from approved artists |
| `GET` | `/api/albums/:id` | Public album if published; draft owner/admin access where permitted |

Optional Bearer authentication is used for album GETs so owners and admins can view restricted drafts while anonymous requests remain anonymous.

### Authenticated routes

| Method | Path | Access/Purpose |
|---|---|---|
| `GET` | `/api/albums/mine` | Approved artist's albums, including drafts |
| `POST` | `/api/albums` | Artist or admin; creates draft |
| `PATCH` | `/api/albums/:id` | Owner artist or admin |
| `PATCH` | `/api/albums/:id/publish` | Owner artist or admin |
| `PATCH` | `/api/albums/:id/unpublish` | Owner artist or admin |
| `PUT` | `/api/albums/:id/cover` | Owner artist or admin album-cover upload |
| `DELETE` | `/api/albums/:id/cover` | Owner artist or admin album-cover removal |
| `DELETE` | `/api/albums/:id` | Owner artist or admin; blocked if tracks exist |

Album behavior includes:

- Public lists include only `isPublished=true` albums whose artist status is approved
- Artists create albums under their own approved `artistProfile`; body `artistId` is ignored
- Admin creates require an approved `artistId`
- Creation always ignores publication, track, URL, and public-ID fields and creates a draft
- Publishing requires at least one track and an approved artist
- Owner management requires the actor to be an admin or an artist linked to the album's approved artist
- Drafts and non-approved-artist albums are hidden publicly
- Album cover uploads use field `cover`, memory storage, and a 2 MB JPEG/PNG/WebP limit
- Covers are uploaded to `spotify/albums` with 600x600 crop-fill
- Cloudinary invalid-image failures use `400 INVALID_IMAGE`; missing configuration uses `503 IMAGE_UPLOAD_NOT_CONFIGURED`

## Tracks

Tracks support public playback/discovery and owner/admin draft management.

### Public routes

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/tracks` | Public tracks with search/filter/pagination/sorting |
| `GET` | `/api/tracks/:id` | Public track; optional auth allows an owner/admin to view restricted drafts |
| `POST` | `/api/tracks/:id/play` | Record one play for a public track |

### Authenticated routes

| Method | Path | Access/Purpose |
|---|---|---|
| `GET` | `/api/tracks/mine` | Approved artist's tracks, including drafts |
| `POST` | `/api/tracks` | Artist or admin track upload |
| `PATCH` | `/api/tracks/:id` | Owner artist or admin metadata/album move |
| `PATCH` | `/api/tracks/:id/publish` | Owner artist or admin publish |
| `PATCH` | `/api/tracks/:id/unpublish` | Owner artist or admin unpublish |
| `PUT` | `/api/tracks/:id/audio` | Owner artist or admin audio replacement |
| `PUT` | `/api/tracks/:id/cover` | Owner artist or admin cover upload |
| `DELETE` | `/api/tracks/:id/cover` | Owner artist or admin cover removal |
| `DELETE` | `/api/tracks/:id` | Owner artist or admin deletion |

Track visibility requires:

- Track `isPublished=true`
- Approved artist status
- No album, or a published album

Audio uses multipart field `audio`, memory storage, and a 15 MB limit. Supported MIME types include MPEG MP3, WAV, MP4/M4A, AAC, OGG, and FLAC. Duration is taken from the Cloudinary upload result, while track covers use field `cover`, JPEG/PNG/WebP validation, and a 2 MB limit.

Track deletion removes album references, Library liked/recently-played references, and Playlist track references. Cloudinary media cleanup is best effort for deletes and replacements.

## Playlists

Any authenticated user can create playlists. A playlist has an owner, publication state, description, cover, and stored track entries.

### Public routes

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/playlists` | Public playlists with active owners |
| `GET` | `/api/playlists/:id` | Viewable public/private playlist details |

### Authenticated routes

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/playlists/mine` | The actor's public and private playlists |
| `POST` | `/api/playlists` | Create a playlist |
| `PATCH` | `/api/playlists/:id` | Owner update |
| `DELETE` | `/api/playlists/:id` | Owner or admin delete |
| `POST` | `/api/playlists/:id/tracks` | Owner add public track |
| `DELETE` | `/api/playlists/:id/tracks/:trackId` | Owner remove track |
| `PUT` | `/api/playlists/:id/tracks/order` | Owner reorder visible tracks |
| `PUT` | `/api/playlists/:id/cover` | Owner cover upload |
| `DELETE` | `/api/playlists/:id/cover` | Owner cover removal |

Visibility and ownership rules:

- Public playlists require `isPublic=true` and an active owner
- Owners and admins can view private playlists; non-owner users and anonymous requests receive `404`
- Admins may delete playlists but cannot edit, add, reorder, or upload covers for another user's playlist
- Playlist writes are owner-only
- Public track filtering is reused for playlist responses
- Draft, non-approved-artist, and unpublished-album tracks remain stored but hidden from non-admin playlist responses
- Playlist entries cannot contain duplicate tracks

Playlist details include track count, duration, stored-order tracks, owner summary, and timestamps. Without an explicit cover, the response can fall back to the first visible track cover.

Playlist covers use multipart field `cover`, memory storage, a 2 MB JPEG/PNG/WebP limit, and `spotify/playlists` Cloudinary storage with 600x600 crop-fill.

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
GET    /api/tracks/mine
POST   /api/tracks
GET    /api/tracks/:id
POST   /api/tracks/:id/play
PATCH  /api/tracks/:id
PATCH  /api/tracks/:id/publish
PATCH  /api/tracks/:id/unpublish
PUT    /api/tracks/:id/audio
PUT    /api/tracks/:id/cover
DELETE /api/tracks/:id/cover
DELETE /api/tracks/:id
```

### Albums

```text
GET    /api/albums
GET    /api/albums/mine
POST   /api/albums
GET    /api/albums/:id
PATCH  /api/albums/:id
PATCH  /api/albums/:id/publish
PATCH  /api/albums/:id/unpublish
PUT    /api/albums/:id/cover
DELETE /api/albums/:id/cover
DELETE /api/albums/:id
```

### Playlists

```text
GET    /api/playlists
GET    /api/playlists/mine
POST   /api/playlists
GET    /api/playlists/:id
PATCH  /api/playlists/:id
DELETE /api/playlists/:id
POST   /api/playlists/:id/tracks
DELETE /api/playlists/:id/tracks/:trackId
PUT    /api/playlists/:id/tracks/order
PUT    /api/playlists/:id/cover
DELETE /api/playlists/:id/cover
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
- Optional Bearer authentication for public album/other optional-user routes
- Multipart avatar, artist-image, album-cover, track-cover, and track-audio upload handling
- Multipart playlist-cover upload handling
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

### Albums

- Public pagination, search, artist filter, type filter, newest/oldest/title sorts: `200`
- Seeded album GET with populated artist and tracks: `200`
- `coverPublicId` was absent
- Artist body-whitelist test: `201`; other artist ID, publication, tracks, cover URL, and public ID were ignored
- Created album was a draft with no tracks or cover
- Cross-artist update/publish/unpublish/delete: `403`
- Cross-artist draft GET: `404`
- Normal-user update: `403`
- Write without token: `401`
- Admin create valid approved artist: `201`
- Admin create missing/non-approved/non-existent artist: `400` or `404`
- Admin edit/delete/draft GET: `200`
- Admin GET `/mine`: `403`
- Seeded publish/unpublish cycle: `200`
- Unpublished album disappeared from public list, anonymous GET, and artist album page
- Album cover `.txt`: `400`
- Album cover over 2 MB: `400`
- Corrupt PNG: `400 INVALID_IMAGE`
- Valid 1x1 PNG: `200` with `coverUrl`
- Album cover remove: `200`
- Valid avatar and artist-image PNG routes: `200`
- Delete album with tracks: `409`
- Fresh empty album delete: `200`
- Fresh album ID was removed from `Library.savedAlbums`
- Artist albums never returned drafts
- Cloudinary was configured during valid-image tests

### Playlists

- Create whitelist and duplicate-track tests: passed
- Private owner/second-user/admin visibility: passed
- Public, private, and inactive-owner public visibility: passed
- Parallel duplicate add produced exactly one `200` and one stored entry
- Missing-track add/remove now uses `404 TRACK_NOT_FOUND`
- Valid reorder and addedAt preservation: passed
- Missing, extra, duplicate, and invalid reorder inputs: passed or route-validation handling
- Hidden tracks are filtered for owner/anonymous playlist responses and remain visible to admin
- Playlist cover `.txt`, over-2-MB, corrupt-PNG, valid-PNG, replacement, removal, and fallback behavior: executed
- Unauthorized playlist cover upload did not change Cloudinary `spotify/playlists` count
- Directly seeded 500-entry playlist: 501st add returned `409 PLAYLIST_TRACK_LIMIT`
- Owner delete and admin delete playlist: passed
- Track deletion removes the track from an existing playlist
- Public user profiles list public playlists and visible track counts
- Playlist Cloudinary test assets were cleaned; final folder counts were zero

### Tracks

- Public track list and detail smoke tests: `200`
- Real `backend/test-audio.mp3` upload with `audio/mpeg`: `201`
- Cloudinary duration for the real MP3: 18 seconds
- Draft tracks were created with `isPublished=false`
- Draft/public visibility and owner `/mine` checks passed
- Track public/artist/album visibility follows published track, approved artist, and published album rules
- Seeded-track publish/unpublish cycle: `200`
- Hidden tracks were absent from public list/detail/top tracks/album public tracks
- Public play counter increments by exactly 1; five rapid calls incremented by exactly 5
- Invalid track ObjectId filters now return `400`
- Text search for the seeded title `Night` returned the expected track
- Cover `.txt`/over-2-MB/corrupt-PNG: `400`
- Valid track cover PNG: `200`
- Track cover removal: `200`
- Track moves and detach: move `200`, detach `200`
- Move to another artist's album: `400`
- Replace audio: `200`; URL changed and old asset lookup failed
- Strict delete cleanup: delete `200`; before counts were liked/recently-played/playlist `4/4/1`, after `0/0/0`
- Rollback save-stub simulation could not be performed safely across the separate running server process
- Cloudinary test folders were cleaned using the Admin API; final counts were `0`
