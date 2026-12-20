import mongoose from "mongoose";

const { Schema } = mongoose;

const artistSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Artist name is required"],
      trim: true,
      minlength: [1, "Artist name is required"],
      maxlength: [100, "Artist name cannot exceed 100 characters"],
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [1000, "Bio cannot exceed 1000 characters"],
    },
    imageUrl: {
      type: String,
      trim: true,
      maxlength: [2048, "Image URL cannot exceed 2048 characters"],
    },
    genres: [
      {
        type: String,
        trim: true,
        maxlength: [50, "Genre cannot exceed 50 characters"],
      },
    ],
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    followersCount: {
      type: Number,
      default: 0,
      min: [0, "Followers count cannot be negative"],
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

artistSchema.index({ name: "text" });

export const Artist = mongoose.model("Artist", artistSchema);
