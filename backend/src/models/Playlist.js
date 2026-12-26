import mongoose from "mongoose";

const { Schema } = mongoose;

const playlistTrackSchema = new Schema(
  {
    track: {
      type: Schema.Types.ObjectId,
      ref: "Track",
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const playlistSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Playlist name is required"],
      trim: true,
      minlength: [1, "Playlist name is required"],
      maxlength: [100, "Playlist name cannot exceed 100 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, "Description cannot exceed 300 characters"],
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Owner is required"],
    },
    coverUrl: {
      type: String,
      trim: true,
      maxlength: [2048, "Cover URL cannot exceed 2048 characters"],
    },
    coverPublicId: {
      type: String,
      trim: true,
      maxlength: [255, "Cover public ID cannot exceed 255 characters"],
      select: false,
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    tracks: {
      type: [playlistTrackSchema],
      default: [],
    },
  },
  { timestamps: true },
);

playlistSchema.index({ owner: 1 });
playlistSchema.index({ name: "text" });

export const Playlist = mongoose.model("Playlist", playlistSchema);
