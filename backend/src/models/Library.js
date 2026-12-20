import mongoose from "mongoose";

const { Schema } = mongoose;

const recentlyPlayedSchema = new Schema(
  {
    track: {
      type: Schema.Types.ObjectId,
      ref: "Track",
    },
    playedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const librarySchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      unique: true,
    },
    likedTracks: [
      {
        type: Schema.Types.ObjectId,
        ref: "Track",
      },
    ],
    savedAlbums: [
      {
        type: Schema.Types.ObjectId,
        ref: "Album",
      },
    ],
    followedArtists: [
      {
        type: Schema.Types.ObjectId,
        ref: "Artist",
      },
    ],
    recentlyPlayed: {
      type: [recentlyPlayedSchema],
      default: [],
    },
  },
  { timestamps: true },
);

export const Library = mongoose.model("Library", librarySchema);
