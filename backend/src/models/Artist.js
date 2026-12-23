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
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "approved",
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [300, "Rejection reason cannot exceed 300 characters"],
    },
    imagePublicId: {
      type: String,
      trim: true,
      maxlength: [255, "Image public ID cannot exceed 255 characters"],
      select: false,
    },
  },
  { timestamps: true },
);

artistSchema.index({ name: "text" });
artistSchema.index({ status: 1 });

export const Artist = mongoose.model("Artist", artistSchema);
