import mongoose from "mongoose";

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [50, "Name cannot exceed 50 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, "Email cannot exceed 254 characters"],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Email is invalid"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      maxlength: [200, "Password cannot exceed 200 characters"],
      select: false,
    },
    role: {
      type: String,
      enum: ["user", "artist", "admin"],
      default: "user",
    },
    avatarUrl: {
      type: String,
      trim: true,
      maxlength: [2048, "Avatar URL cannot exceed 2048 characters"],
    },
    avatarPublicId: {
      type: String,
      trim: true,
      maxlength: [255, "Avatar public ID cannot exceed 255 characters"],
      select: false,
    },
    refreshToken: {
      type: String,
      trim: true,
      maxlength: [4096, "Refresh token cannot exceed 4096 characters"],
      select: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    artistProfile: {
      type: Schema.Types.ObjectId,
      ref: "Artist",
    },
  },
  { timestamps: true },
);

export const User = mongoose.model("User", userSchema);
