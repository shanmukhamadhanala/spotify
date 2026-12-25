import mongoose from "mongoose";

const { Schema } = mongoose;

const trackSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, "Track title is required"],
      trim: true,
      maxlength: [150, "Track title cannot exceed 150 characters"],
    },
    artist: {
      type: Schema.Types.ObjectId,
      ref: "Artist",
      required: [true, "Artist is required"],
    },
    album: {
      type: Schema.Types.ObjectId,
      ref: "Album",
    },
    durationSec: {
      type: Number,
      required: [true, "Duration is required"],
      min: [1, "Duration must be at least 1 second"],
    },
    audioUrl: {
      type: String,
      required: [true, "Audio URL is required"],
      trim: true,
      maxlength: [2048, "Audio URL cannot exceed 2048 characters"],
    },
    audioPublicId: {
      type: String,
      trim: true,
      maxlength: [255, "Audio public ID cannot exceed 255 characters"],
      select: false,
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
    trackNumber: {
      type: Number,
      min: [1, "Track number must be at least 1"],
    },
    genres: [
      {
        type: String,
        trim: true,
        maxlength: [50, "Genre cannot exceed 50 characters"],
      },
    ],
    playCount: {
      type: Number,
      default: 0,
      min: [0, "Play count cannot be negative"],
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

trackSchema.index({ title: "text" });
trackSchema.index({ artist: 1 });
trackSchema.index({ album: 1 });
trackSchema.index({ playCount: -1 });

export const Track = mongoose.model("Track", trackSchema);
