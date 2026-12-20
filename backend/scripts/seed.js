import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";

const backendEnvPath = fileURLToPath(
  new URL("../.env", import.meta.url),
);
const projectEnvPath = fileURLToPath(
  new URL("../../.env", import.meta.url),
);

dotenv.config({ path: backendEnvPath });
dotenv.config({ path: projectEnvPath });

process.env.MONGODB_URI ??= "mongodb://127.0.0.1:27017/spotify";
process.env.JWT_ACCESS_SECRET ??= "seed-only-access-secret";
process.env.JWT_REFRESH_SECRET ??= "seed-only-refresh-secret";

const { connectDatabase } = await import("../src/config/db.js");
const {
  User,
  Artist,
  Album,
  Track,
  Playlist,
  Library,
} = await import("../src/models/index.js");

const placeholderCover = (name) =>
  `https://placehold.co/600x600/png?text=${encodeURIComponent(name)}`;
const placeholderAudio = (name) =>
  `https://example.com/audio/${encodeURIComponent(name)}.mp3`;

const seed = async () => {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Seed script cannot run when NODE_ENV is production");
  }

  await connectDatabase();

  await Promise.all([
    Library.deleteMany({}),
    Playlist.deleteMany({}),
    Track.deleteMany({}),
    Album.deleteMany({}),
    Artist.deleteMany({}),
    User.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash("Password123!", 12);

  const [admin, normalOne, normalTwo, artistUser] = await User.insertMany([
    {
      name: "Spotify Admin",
      email: "admin@spotify.test",
      password: passwordHash,
      role: "admin",
    },
    {
      name: "Alex Listener",
      email: "alex@spotify.test",
      password: passwordHash,
      role: "user",
    },
    {
      name: "Jamie Listener",
      email: "jamie@spotify.test",
      password: passwordHash,
      role: "user",
    },
    {
      name: "Morgan Artist",
      email: "artist@spotify.test",
      password: passwordHash,
      role: "artist",
    },
  ]);

  const artists = await Artist.insertMany([
    {
      name: "The Midnight Echo",
      bio: "A seeded independent artist.",
      imageUrl: placeholderCover("Midnight Echo"),
      genres: ["Pop", "Electronic"],
      user: artistUser._id,
      followersCount: 1200,
      isVerified: true,
    },
    {
      name: "Nova Fields",
      bio: "A seeded indie artist.",
      imageUrl: placeholderCover("Nova Fields"),
      genres: ["Indie", "Alternative"],
      followersCount: 850,
    },
    {
      name: "Blue Harbor",
      bio: "A seeded acoustic artist.",
      imageUrl: placeholderCover("Blue Harbor"),
      genres: ["Acoustic", "Folk"],
      followersCount: 420,
    },
  ]);

  await User.updateOne(
    { _id: artistUser._id },
    { $set: { artistProfile: artists[0]._id } },
  );

  const albums = await Album.insertMany([
    {
      title: "Midnight Signals",
      artist: artists[0]._id,
      coverUrl: placeholderCover("Midnight Signals"),
      releaseDate: new Date("2025-01-15"),
      genre: "Electronic",
      type: "album",
    },
    {
      title: "Neon Afterglow",
      artist: artists[0]._id,
      coverUrl: placeholderCover("Neon Afterglow"),
      releaseDate: new Date("2025-04-20"),
      genre: "Pop",
      type: "ep",
    },
    {
      title: "Open Horizons",
      artist: artists[1]._id,
      coverUrl: placeholderCover("Open Horizons"),
      releaseDate: new Date("2024-08-08"),
      genre: "Indie",
      type: "album",
    },
    {
      title: "Quiet Coast",
      artist: artists[2]._id,
      coverUrl: placeholderCover("Quiet Coast"),
      releaseDate: new Date("2024-11-11"),
      genre: "Folk",
      type: "single",
    },
  ]);

  const trackDefinitions = [
    ["Night Drive", artists[0], albums[0], 228, "Electronic"],
    ["Static Hearts", artists[0], albums[0], 205, "Electronic"],
    ["Satellite", artists[0], albums[0], 244, "Pop"],
    ["Afterglow", artists[0], albums[1], 198, "Pop"],
    ["Color Lines", artists[0], albums[1], 221, "Electronic"],
    ["Open Horizons", artists[1], albums[2], 236, "Indie"],
    ["Wildflowers", artists[1], albums[2], 194, "Alternative"],
    ["Glass Cities", artists[1], albums[2], 252, "Indie"],
    ["Quiet Coast", artists[2], albums[3], 189, "Folk"],
    ["Harbor Lights", artists[2], albums[2], 212, "Folk"],
    ["Homeward", artists[2], albums[2], 203, "Acoustic"],
    ["Last Tide", artists[2], albums[3], 231, "Acoustic"],
  ];

  const tracks = await Track.insertMany(
    trackDefinitions.map(([title, artist, album, durationSec, genre], index) => ({
      title,
      artist: artist._id,
      album: album._id,
      durationSec,
      audioUrl: placeholderAudio(title),
      audioPublicId: `seed-track-${index + 1}`,
      coverUrl: placeholderCover(title),
      genres: [genre],
      playCount: (index + 1) * 137,
      isPublished: true,
    })),
  );

  for (let index = 0; index < albums.length; index += 1) {
    const albumTrackIds =
      index === 0
        ? tracks.slice(0, 3).map((track) => track._id)
        : index === 1
          ? tracks.slice(3, 5).map((track) => track._id)
          : index === 2
            ? tracks.slice(5, 8).concat(tracks.slice(9, 11)).map((track) => track._id)
            : tracks.slice(8, 9).concat(tracks.slice(11, 12)).map((track) => track._id);

    await Album.updateOne(
      { _id: albums[index]._id },
      { $set: { tracks: albumTrackIds } },
    );
  }

  await Playlist.insertMany([
    {
      name: "Seed Public Mix",
      description: "A public playlist created by the seed script.",
      owner: normalOne._id,
      coverUrl: placeholderCover("Public Mix"),
      isPublic: true,
      tracks: tracks.slice(0, 5).map((track) => ({ track: track._id })),
    },
    {
      name: "Seed Private Mix",
      description: "A private playlist created by the seed script.",
      owner: normalTwo._id,
      coverUrl: placeholderCover("Private Mix"),
      isPublic: false,
      tracks: tracks.slice(5, 10).map((track) => ({ track: track._id })),
    },
  ]);

  await Library.insertMany(
    [admin, normalOne, normalTwo, artistUser].map((user, index) => ({
      user: user._id,
      likedTracks: tracks.slice(index, index + 3).map((track) => track._id),
      savedAlbums: albums.slice(index % albums.length, (index % albums.length) + 1).map(
        (album) => album._id,
      ),
      followedArtists: [artists[index % artists.length]._id],
      recentlyPlayed: tracks.slice(index, index + 2).map((track) => ({
        track: track._id,
      })),
    })),
  );

  const counts = {
    users: await User.countDocuments(),
    artists: await Artist.countDocuments(),
    albums: await Album.countDocuments(),
    tracks: await Track.countDocuments(),
    playlists: await Playlist.countDocuments(),
    libraries: await Library.countDocuments(),
  };

  console.log("Seed summary:", counts);
};

try {
  await seed();
} catch (error) {
  console.error("Seed failed:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
