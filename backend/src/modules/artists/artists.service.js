import mongoose from "mongoose";
import { isCloudinaryConfigured, uploadArtistImageBuffer, deleteCloudinaryAsset } from "../../config/cloudinary.js";
import { Artist } from "../../models/Artist.js";
import { User } from "../../models/User.js";
import { Album } from "../../models/Album.js";
import { Track } from "../../models/Track.js";
import { Library } from "../../models/Library.js";
import { AppError } from "../../utils/AppError.js";

const validId = (id) => mongoose.isValidObjectId(id);
const notFound = () => new AppError(404, "ARTIST_NOT_FOUND", "Artist not found");
const forbidden = () => new AppError(403, "FORBIDDEN", "You cannot modify this artist");
const safeArtist = (artist) => {
  const value = typeof artist.toObject === "function" ? artist.toObject() : { ...artist };
  delete value.imagePublicId;
  return value;
};
const positiveInt = (value, fallback, maximum) => {
  const number = Number.parseInt(value, 10);
  if (!Number.isInteger(number) || number < 1) return fallback;
  return maximum ? Math.min(number, maximum) : number;
};
const canModify = (actor, artist) =>
  actor.role === "admin" ||
  (actor.role === "artist" &&
    artist.user &&
    artist.user.toString() === actor._id.toString());

export class ArtistsService {
  async applyForArtist(userId, { name, bio, genres }) {
    const user = await User.findById(userId);
    if (!user || user.role !== "user") {
      throw new AppError(409, "ARTIST_APPLICATION_NOT_ALLOWED", "Artist application is not allowed");
    }
    if (user.artistProfile) {
      throw new AppError(409, "ARTIST_PROFILE_EXISTS", "User already has an artist profile");
    }
    const pending = await Artist.findOne({ user: userId, status: "pending" });
    if (pending) {
      throw new AppError(409, "ARTIST_APPLICATION_EXISTS", "A pending application already exists");
    }
    const artist = await Artist.create({
      name,
      bio,
      genres,
      user: userId,
      status: "pending",
      isVerified: false,
    });
    return safeArtist(artist);
  }

  async getMyArtistProfile(userId) {
    const artist = await Artist.findOne({ user: userId });
    if (!artist) throw notFound();
    return safeArtist(artist);
  }

  async listArtists({ q, genre, verified, page, limit, sort }) {
    const filter = { status: "approved" };
    if (q) filter.$text = { $search: q };
    if (genre) filter.genres = genre;
    if (verified !== undefined) filter.isVerified = verified === "true";

    const currentPage = positiveInt(page, 1);
    const currentLimit = positiveInt(limit, 20, 50);
    const sortOptions =
      sort === "name" ? { name: 1 } :
      sort === "followers" ? { followersCount: -1 } :
      sort === "newest" ? { createdAt: -1 } : { createdAt: -1 };

    const [items, total] = await Promise.all([
      Artist.find(filter)
        .select("-imagePublicId")
        .sort(sortOptions)
        .skip((currentPage - 1) * currentLimit)
        .limit(currentLimit),
      Artist.countDocuments(filter),
    ]);

    return {
      items: items.map(safeArtist),
      page: currentPage,
      limit: currentLimit,
      total,
      totalPages: Math.ceil(total / currentLimit),
    };
  }

  async getArtist(id) {
    if (!validId(id)) throw notFound();
    const artist = await Artist.findOne({ _id: id, status: "approved" })
      .select("-imagePublicId")
      .populate("user", "_id");
    if (!artist) throw notFound();
    return safeArtist(artist);
  }

  async getArtistAlbums(id, { page, limit }) {
    if (!validId(id)) throw notFound();
    const artist = await Artist.findOne({ _id: id, status: "approved" });
    if (!artist) throw notFound();
    const currentPage = positiveInt(page, 1);
    const currentLimit = positiveInt(limit, 20, 50);
    const filter = { artist: artist._id, isPublished: true };
    const [albums, total] = await Promise.all([
      Album.find(filter).sort({ releaseDate: -1, createdAt: -1 })
        .skip((currentPage - 1) * currentLimit).limit(currentLimit),
      Album.countDocuments(filter),
    ]);
    return {
      items: albums.map((album) => ({
        id: album._id,
        title: album.title,
        coverUrl: album.coverUrl,
        releaseDate: album.releaseDate,
        type: album.type,
        trackCount: album.tracks?.length ?? 0,
      })),
      page: currentPage,
      limit: currentLimit,
      total,
      totalPages: Math.ceil(total / currentLimit),
    };
  }

  async getTopTracks(id, { limit }) {
    if (!validId(id)) throw notFound();
    const artist = await Artist.findOne({ _id: id, status: "approved" });
    if (!artist) throw notFound();
    const publishedAlbums = await Album.find({ isPublished: true }).select("_id");
    const publishedAlbumIds = publishedAlbums.map((album) => album._id);
    const trackLimit = positiveInt(limit, 10, 50);
    const tracks = await Track.find({
      artist: artist._id,
      isPublished: true,
      $or: [
        { album: { $exists: false } },
        { album: null },
        { album: { $in: publishedAlbumIds } },
      ],
    })
      .sort({ playCount: -1 }).limit(trackLimit).populate("album", "title coverUrl");
    return tracks;
  }

  async updateArtist(actor, id, { name, bio, genres, isVerified }) {
    if (!validId(id)) throw notFound();
    const artist = await Artist.findById(id);
    if (!artist) throw notFound();
    if (!canModify(actor, artist)) throw forbidden();

    if (name !== undefined) artist.name = name;
    if (bio !== undefined) artist.bio = bio;
    if (genres !== undefined) artist.genres = genres;
    if (actor.role === "admin" && isVerified !== undefined) artist.isVerified = isVerified;
    await artist.save();
    return safeArtist(artist);
  }

  async updateArtistImage(actor, id, file) {
    if (!isCloudinaryConfigured()) throw new AppError(503, "IMAGE_UPLOAD_NOT_CONFIGURED", "Image upload is not configured");
    if (!validId(id)) throw notFound();
    const artist = await Artist.findById(id).select("+imagePublicId");
    if (!artist) throw notFound();
    if (!canModify(actor, artist)) throw forbidden();
    const previous = artist.imagePublicId;
    const uploaded = await uploadArtistImageBuffer(file.buffer);
    artist.imageUrl = uploaded.secure_url;
    artist.imagePublicId = uploaded.public_id;
    await artist.save();
    if (previous) try { await deleteCloudinaryAsset(previous); } catch {}
    return safeArtist(await Artist.findById(id));
  }

  async removeArtistImage(actor, id) {
    if (!validId(id)) throw notFound();
    const artist = await Artist.findById(id).select("+imagePublicId");
    if (!artist) throw notFound();
    if (!canModify(actor, artist)) throw forbidden();
    if (artist.imagePublicId) try { await deleteCloudinaryAsset(artist.imagePublicId); } catch {}
    artist.imageUrl = undefined;
    artist.imagePublicId = undefined;
    await artist.save();
    return safeArtist(await Artist.findById(id));
  }

  async adminCreateArtist({ name, bio, genres, userId }) {
    if (userId) {
      if (!validId(userId)) throw new AppError(404, "USER_NOT_FOUND", "User not found");
      const user = await User.findById(userId);
      if (!user || !user.isActive) throw new AppError(404, "USER_NOT_FOUND", "User not found");
      if (user.artistProfile || await Artist.exists({ user: userId })) throw new AppError(409, "ARTIST_LINK_EXISTS", "User is already linked to an artist");
      if (user.role === "admin") throw new AppError(409, "ARTIST_CREATE_NOT_ALLOWED", "Admin user cannot be linked");
      const artist = await Artist.create({ name, bio, genres, user: userId, status: "approved", isVerified: false });
      user.artistProfile = artist._id;
      user.role = "artist";
      await user.save();
      return safeArtist(artist);
    }
    return safeArtist(await Artist.create({ name, bio, genres, status: "approved", isVerified: false }));
  }

  async listApplications({ status = "pending", page, limit }) {
    const currentPage = positiveInt(page, 1);
    const currentLimit = positiveInt(limit, 20, 50);
    const filter = { status };
    const [items, total] = await Promise.all([
      Artist.find(filter).populate("user", "name email").sort({ createdAt: -1 })
        .skip((currentPage - 1) * currentLimit).limit(currentLimit),
      Artist.countDocuments(filter),
    ]);
    return {
      items: items.map((artist) => ({
        id: artist._id,
        name: artist.name,
        bio: artist.bio,
        genres: artist.genres,
        status: artist.status,
        rejectionReason: artist.rejectionReason,
        applicant: artist.user ? { id: artist.user._id, name: artist.user.name, email: artist.user.email } : null,
      })),
      page: currentPage, limit: currentLimit, total, totalPages: Math.ceil(total / currentLimit),
    };
  }

  async approveApplication(id) {
    if (!validId(id)) throw notFound();
    const artist = await Artist.findById(id);
    if (!artist) throw notFound();
    if (artist.status !== "pending") throw new AppError(409, "APPLICATION_NOT_PENDING", "Application is not pending");
    artist.status = "approved";
    artist.rejectionReason = undefined;
    await artist.save();
    if (artist.user) {
      await User.updateOne({ _id: artist.user }, { $set: { role: "artist", artistProfile: artist._id } });
    }
    return safeArtist(artist);
  }

  async rejectApplication(id, { reason }) {
    if (!validId(id)) throw notFound();
    const artist = await Artist.findById(id);
    if (!artist) throw notFound();
    if (artist.status !== "pending") throw new AppError(409, "APPLICATION_NOT_PENDING", "Application is not pending");
    artist.status = "rejected";
    artist.rejectionReason = reason;
    await artist.save();
    return safeArtist(artist);
  }

  async deleteArtist(id) {
    if (!validId(id)) throw notFound();
    const artist = await Artist.findById(id).select("+imagePublicId");
    if (!artist) throw notFound();
    if (await Album.exists({ artist: artist._id }) || await Track.exists({ artist: artist._id })) {
      throw new AppError(409, "ARTIST_HAS_CONTENT", "Artist still has albums or tracks");
    }
    if (artist.imagePublicId) try { await deleteCloudinaryAsset(artist.imagePublicId); } catch {}
    if (artist.user) {
      await User.updateOne(
        { _id: artist.user, role: { $ne: "admin" } },
        { $set: { role: "user", artistProfile: null } },
      );
    }
    await Library.updateMany({}, { $pull: { followedArtists: artist._id } });
    await Artist.deleteOne({ _id: artist._id });
    return { deleted: true };
  }
}
