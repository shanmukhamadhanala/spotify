import mongoose from "mongoose";

const { Schema } = mongoose;

const albumSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, "Album title is required"],
      trim: true,
      maxlength: [150, "Album title cannot exceed 150 characters"],
    },
    artist: {
      type: Schema.Types.ObjectId,
      ref: "Artist",
      required: [true, "Artist is required"],
    },
    coverUrl: {
      type: String,
      trim: true,
      maxlength: [2048, "Cover URL cannot exceed 2048 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, "Description cannot exceed 1000 characters"],
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    coverPublicId: {
      type: String,
      trim: true,
      maxlength: [255, "Cover public ID cannot exceed 255 characters"],
      select: false,
    },
    releaseDate: Date,
    genre: {
      type: String,
      trim: true,
      maxlength: [50, "Genre cannot exceed 50 characters"],
    },
    type: {
      type: String,
      enum: ["album", "single", "ep"],
      default: "album",
    },
    tracks: [
      {
        type: Schema.Types.ObjectId,
        ref: "Track",
      },
    ],
  },
  { timestamps: true },
);

albumSchema.index({ artist: 1 });
albumSchema.index({ title: "text" });

export const Album = mongoose.model("Album", albumSchema);
