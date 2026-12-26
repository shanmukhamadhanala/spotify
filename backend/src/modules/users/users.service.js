import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { isCloudinaryConfigured, uploadAvatarBuffer, deleteCloudinaryAsset } from "../../config/cloudinary.js";
import { User } from "../../models/User.js";
import { Playlist } from "../../models/Playlist.js";
import { Track } from "../../models/Track.js";
import { getPublicTrackFilter } from "../tracks/tracks.service.js";
import { AppError } from "../../utils/AppError.js";

const safeUser = (user) => {
  const value = typeof user.toObject === "function" ? user.toObject() : { ...user };
  delete value.password;
  delete value.refreshToken;
  delete value.avatarPublicId;
  return value;
};

const cloudinaryUnavailable = () =>
  new AppError(
    503,
    "IMAGE_UPLOAD_NOT_CONFIGURED",
    "Image upload is not configured",
  );

export class UsersService {
  async getProfile(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }
    return safeUser(user);
  }

  async updateProfile(userId, { name }) {
    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { name } },
      { new: true, runValidators: true },
    );
    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }
    return safeUser(user);
  }

  async changePassword(userId, { currentPassword, newPassword }) {
    const user = await User.findById(userId).select("+password");
    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      throw new AppError(401, "INVALID_PASSWORD", "Current password is incorrect");
    }

    const samePassword = await bcrypt.compare(newPassword, user.password);
    if (samePassword) {
      throw new AppError(
        400,
        "PASSWORD_UNCHANGED",
        "New password must be different from the current password",
      );
    }

    user.password = await bcrypt.hash(newPassword, 12);
    user.refreshToken = undefined;
    await user.save();

    return { message: "Password changed successfully" };
  }

  async updateAvatar(userId, file) {
    if (!isCloudinaryConfigured()) {
      throw cloudinaryUnavailable();
    }

    const user = await User.findById(userId).select("+avatarPublicId");
    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }

    const previousPublicId = user.avatarPublicId;
    const result = await uploadAvatarBuffer(file.buffer);
    user.avatarUrl = result.secure_url;
    user.avatarPublicId = result.public_id;
    await user.save();

    if (previousPublicId) {
      try {
        await deleteCloudinaryAsset(previousPublicId);
      } catch {
        // Avatar replacement succeeded; cleanup failure must not fail the request.
      }
    }

    return safeUser(await User.findById(userId));
  }

  async removeAvatar(userId) {
    const user = await User.findById(userId).select("+avatarPublicId");
    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }

    if (user.avatarPublicId) {
      try {
        await deleteCloudinaryAsset(user.avatarPublicId);
      } catch {
        // The local profile should still be cleared if Cloudinary cleanup fails.
      }
    }

    user.avatarUrl = undefined;
    user.avatarPublicId = undefined;
    await user.save();
    return safeUser(await User.findById(userId));
  }

  async getPublicProfile(userId) {
    if (!mongoose.isValidObjectId(userId)) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }

    const user = await User.findById(userId);
    if (!user || user.isActive === false) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }

    const playlists = await Playlist.find({
      owner: user._id,
      isPublic: true,
    }).select("_id name coverUrl tracks");

    const publicTrackFilter = await getPublicTrackFilter();
    const publicTrackIds = await Track.find(publicTrackFilter).distinct("_id");
    const publicTrackIdSet = new Set(publicTrackIds.map((id) => id.toString()));

    return {
      id: user._id,
      name: user.name,
      avatarUrl: user.avatarUrl,
      role: user.role,
      artistProfile: user.artistProfile,
      createdAt: user.createdAt,
      playlists: playlists.map((playlist) => ({
        id: playlist._id,
        name: playlist.name,
        coverUrl: playlist.coverUrl,
        trackCount: (playlist.tracks ?? []).filter((entry) =>
          publicTrackIdSet.has((entry.track ?? entry).toString()),
        ).length,
      })),
    };
  }

  async deleteAccount(userId, { password }) {
    const user = await User.findById(userId).select("+password");
    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }

    const matches = await bcrypt.compare(password, user.password);
    if (!matches) {
      throw new AppError(401, "INVALID_PASSWORD", "Password is incorrect");
    }

    user.isActive = false;
    user.refreshToken = undefined;
    await user.save();
    return { message: "Account deleted successfully" };
  }
}
