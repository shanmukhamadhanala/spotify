# Spotify MERN Project

This repository contains the Spotify backend currently under development.

## Development Status

### Completed

- Express application and server entry point
- MongoDB connection configuration
- Environment configuration loaded from the repository root `.env`
- Backend middleware skeleton
- API route skeletons for eight modules
- Mongoose Phase 1 database models
- Database seed script and seed data

### Not Implemented Yet

- Controller and service business logic
- Authentication and refresh-token logic
- Password hashing in the authentication service
- Database model/service integration beyond the seed script
- Frontend
- Automated tests

## Repository Structure

```text
spotify/
├── .env.example
├── .gitignore
├── README.md
└── backend/
    ├── package.json
    ├── package-lock.json
    ├── scripts/
    │   └── seed.js
    └── src/
        ├── app.js
        ├── server.js
        ├── config/
        │   ├── db.js
        │   └── env.js
        ├── middleware/
        │   ├── asyncHandler.js
        │   ├── authenticate.js
        │   ├── authorize.js
        │   ├── errorHandler.js
        │   ├── notFound.js
        │   └── validate.js
        ├── models/
        │   ├── index.js
        │   ├── User.js
        │   ├── Artist.js
        │   ├── Album.js
        │   ├── Track.js
        │   ├── Playlist.js
        │   └── Library.js
        ├── routes/
        │   └── index.js
        └── modules/
            ├── auth/
            ├── users/
            ├── tracks/
            ├── albums/
            ├── artists/
            ├── playlists/
            ├── library/
            └── admin/
```

## Database Models

The following Mongoose models are implemented:

| Model | Purpose |
|---|---|
| `User` | Accounts, roles, profile, active state, and artist-profile relation |
| `Artist` | Artist metadata, genres, followers, verification, and user relation |
| `Album` | Album metadata and related artist/tracks |
| `Track` | Track metadata, audio, artist/album relations, and play count |
| `Playlist` | User-owned playlist and ordered track entries |
| `Library` | Per-user liked tracks, saved albums, followed artists, and history |

Models use Mongoose timestamps and declared indexes for the intended text, relation, ownership, and popularity queries.

The password and refresh-token fields use `select: false`. Passwords are not hashed by Mongoose hooks; the seed script hashes seed passwords with `bcryptjs`, and authentication hashing is planned for the future auth service.

## API Route Skeleton

All routes are mounted under `/api`.

### Authentication

```text
POST /api/auth/register
POST /api/auth/login
POST /api/auth/refresh
POST /api/auth/logout
```

### Users

```text
GET   /api/users/me
PATCH /api/users/me
GET   /api/users/:userId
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
GET /api/artists/:artistId
GET /api/artists/:artistId/tracks
GET /api/artists/:artistId/albums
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

The backend currently includes:

- JWT Bearer authentication
- Role authorization
- Request validation support
- Async error forwarding
- Consistent JSON error handling
- 404 handling
- Helmet, CORS, request parsing, and API rate limiting

Module controllers and services remain skeletons.

## Setup

1. From the repository root, copy `.env.example` to `.env`:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Set valid environment values:

   ```text
   PORT=5000
   CLIENT_ORIGIN=http://localhost:5173
   MONGODB_URI=mongodb://127.0.0.1:27017/spotify
   JWT_ACCESS_SECRET=replace-with-a-long-random-access-secret
   JWT_REFRESH_SECRET=replace-with-a-long-random-refresh-secret
   ```

   Generate one JWT secret:

   ```powershell
   python -c "import secrets; print(secrets.token_hex(64))"
   ```

   Run it twice and use separate values for the access and refresh secrets.

3. Install dependencies and start MongoDB:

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

The backend loads `.env` from the repository root.

## Seed Data

The seed script resets and recreates:

- 1 admin user
- 2 normal users
- 1 artist-role user
- 3 artists
- 4 albums
- 12 tracks
- 2 playlists
- A library document for every user

Test accounts use `Password123!` as the password.

Current seeded accounts include:

```text
admin@spotify.test
alex@spotify.test
jamie@spotify.test
artist@spotify.test
```

## Database Validation

The Phase 1 database implementation was validated by running the seed twice. Each run produced:

```text
users: 4
artists: 3
albums: 4
tracks: 12
playlists: 2
libraries: 4
```

Additional database checks reported:

- No track with a missing or invalid artist reference
- No track with a missing or invalid album reference
- No album with an empty tracks array
- `artist@spotify.test` has `artistProfile` set
- No duplicate-index or Mongoose warnings were reported

`User.findOne()` excludes `password` by default, while `User.findOne().select('+password')` includes it.
