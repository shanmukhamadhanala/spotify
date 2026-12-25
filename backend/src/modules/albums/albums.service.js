import mongoose from "mongoose";
import { Album } from "../../models/Album.js";
import { Artist } from "../../models/Artist.js";
import { Track } from "../../models/Track.js";
import { Library } from "../../models/Library.js";
import { AppError } from "../../utils/AppError.js";
import {
  isCloudinaryConfigured,
  uploadAlbumCoverBuffer,
  deleteCloudinaryAsset,
} from "../../config/cloudinary.js";

const validId = (id) => mongoose.isValidObjectId(id);
const notFound = () => new AppError(404, "ALBUM_NOT_FOUND", "Album not found");
const positiveInt = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return max ? Math.min(n, max) : n;
};
const safeAlbum = (album) => {
  const value = typeof album.toObject === "function" ? album.toObject() : { ...album };
  delete value.coverPublicId;
  return value;
};

export class AlbumsService {
  async canManage(actor, album) {
    if (actor.role === "admin") return true;
    if (actor.role !== "artist" || !actor.artistProfile) return false;
    if (album.artist?._id ? album.artist._id.toString() !== actor.artistProfile.toString() : album.artist?.toString() !== actor.artistProfile.toString()) return false;
    const artist = await Artist.findById(actor.artistProfile);
    return Boolean(artist && artist.status === "approved");
  }
  async enforceManage(actor, album) {
    if (!(await this.canManage(actor, album))) throw new AppError(403, "FORBIDDEN", "You cannot manage this album");
  }

  async createAlbum(actor, { title, description, genre, type, releaseDate, artistId }) {
    let artist;
    if (actor.role === "admin") {
      if (!artistId || !validId(artistId)) throw new AppError(400, "ARTIST_ID_REQUIRED", "A valid artistId is required");
      artist = await Artist.findOne({ _id: artistId, status: "approved" });
      if (!artist) throw new AppError(404, "ARTIST_NOT_FOUND", "Approved artist not found");
    } else if (actor.role === "artist") {
      if (!actor.artistProfile) throw new AppError(403, "FORBIDDEN", "Artist profile is required");
      artist = await Artist.findOne({ _id: actor.artistProfile, status: "approved" });
      if (!artist) throw new AppError(403, "FORBIDDEN", "Approved artist profile is required");
    } else {
      throw new AppError(403, "FORBIDDEN", "Only artists or admins can create albums");
    }
    const album = await Album.create({
      title, description, genre, type, releaseDate,
      artist: artist._id,
      isPublished: false,
      tracks: [],
    });
    return safeAlbum(album);
  }

  async listAlbums({ q, artist, genre, type, year, page, limit, sort }) {
    const filter = { isPublished: true };
    const approvedArtists = await Artist.find({ status: "approved" }).select("_id");
    const approvedIds = approvedArtists.map((item) => item._id);
    if (artist) {
      if (!validId(artist)) throw notFound();
      if (!approvedIds.some((id) => id.toString() === artist)) filter.artist = { $in: [] };
      else filter.artist = artist;
    }
    if (genre) filter.genre = genre;
    if (type) filter.type = type;
    if (year) {
      const start = new Date(`${year}-01-01T00:00:00.000Z`);
      const end = new Date(`${Number(year) + 1}-01-01T00:00:00.000Z`);
      filter.releaseDate = { $gte: start, $lt: end };
    }
    if (q) filter.$text = { $search: q };

    if (!filter.artist) filter.artist = { $in: approvedIds };

    const currentPage = positiveInt(page, 1);
    const currentLimit = positiveInt(limit, 20, 50);
    const sortOption = sort === "oldest" ? { releaseDate: 1 } : sort === "title" ? { title: 1 } : { releaseDate: -1, createdAt: -1 };
    const [albums, total] = await Promise.all([
      Album.find(filter).populate("artist", "name imageUrl isVerified").sort(sortOption)
        .skip((currentPage - 1) * currentLimit).limit(currentLimit),
      Album.countDocuments(filter),
    ]);
    const visible = albums.filter((album) => album.artist?.status !== "rejected");
    return {
      items: visible.map((album) => ({
        id: album._id,
        title: album.title,
        coverUrl: album.coverUrl,
        releaseDate: album.releaseDate,
        type: album.type,
        genre: album.genre,
        trackCount: album.tracks?.length ?? 0,
        artist: album.artist ? { id: album.artist._id, name: album.artist.name, imageUrl: album.artist.imageUrl, isVerified: album.artist.isVerified } : null,
      })),
      page: currentPage,
      limit: currentLimit,
      total,
      totalPages: Math.ceil(total / currentLimit),
    };
  }

  async getMyAlbums(actor, { page, limit }) {
    if (actor.role === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot use mine");
    if (actor.role !== "artist" || !actor.artistProfile) throw new AppError(403, "FORBIDDEN", "Artist profile is required");
    const artist = await Artist.findById(actor.artistProfile);
    if (!artist || artist.status !== "approved") throw new AppError(403, "FORBIDDEN", "Approved artist profile is required");
    const currentPage = positiveInt(page, 1);
    const currentLimit = positiveInt(limit, 20, 50);
    const filter = { artist: artist._id };
    const [albums, total] = await Promise.all([
      Album.find(filter).sort({ createdAt: -1 }).skip((currentPage - 1) * currentLimit).limit(currentLimit),
      Album.countDocuments(filter),
    ]);
    return {
      items: albums.map((album) => ({
        id: album._id, title: album.title, coverUrl: album.coverUrl, releaseDate: album.releaseDate,
        type: album.type, genre: album.genre, description: album.description,
        trackCount: album.tracks?.length ?? 0, isPublished: album.isPublished,
      })),
      page: currentPage, limit: currentLimit, total, totalPages: Math.ceil(total / currentLimit),
    };
  }

  async getAlbum(id, actor) {
    if (!validId(id)) throw notFound();
    const album = await Album.findById(id).select("-coverPublicId");
    if (!album) throw notFound();
    const artist = await Artist.findById(album.artist);
    if (!artist) throw notFound();
    const ownerAllowed = actor && (await this.canManage(actor, album));
    if ((!album.isPublished || artist.status !== "approved") && actor?.role !== "admin" && !ownerAllowed) throw notFound();

    await album.populate("artist", "name imageUrl isVerified");
    const trackIds = album.tracks ?? [];
    const tracks = await Track.find({ _id: { $in: trackIds }, ...(ownerAllowed || actor?.role === "admin" ? {} : { isPublished: true }) })
      .populate("artist", "name status");
    const byId = new Map(tracks.map((track) => [track._id.toString(), track]));
    const orderedTracks = trackIds.map((trackId) => byId.get(trackId.toString())).filter((track) =>
      track && (ownerAllowed || actor?.role === "admin" || track.artist?.status === "approved"),
    ).map((track) => ({
      id: track._id, title: track.title, durationSec: track.durationSec, audioUrl: track.audioUrl,
      playCount: track.playCount, genres: track.genres, artist: track.artist?.name ? { name: track.artist.name } : null,
    }));
    return {
      id: album._id, title: album.title, description: album.description, coverUrl: album.coverUrl,
      releaseDate: album.releaseDate, type: album.type, genre: album.genre, isPublished: album.isPublished,
      artist: { id: artist._id, name: artist.name, imageUrl: artist.imageUrl, isVerified: artist.isVerified },
      tracks: orderedTracks,
    };
  }

  async updateAlbum(actor, id, { title, description, genre, type, releaseDate }) {
    if (!validId(id)) throw notFound();
    const album = await Album.findById(id);
    if (!album) throw notFound();
    await this.enforceManage(actor, album);
    if (title !== undefined) album.title = title;
    if (description !== undefined) album.description = description;
    if (genre !== undefined) album.genre = genre;
    if (type !== undefined) album.type = type;
    if (releaseDate !== undefined) album.releaseDate = releaseDate;
    await album.save();
    return safeAlbum(album);
  }

  async publishAlbum(actor, id) {
    if (!validId(id)) throw notFound();
    const album = await Album.findById(id);
    if (!album) throw notFound();
    await this.enforceManage(actor, album);
    if (album.isPublished) return safeAlbum(album);
    const artist = await Artist.findById(album.artist);
    if (!artist || artist.status !== "approved") throw new AppError(409, "ALBUM_PUBLISH_NOT_ALLOWED", "Artist must be approved");
    if (!album.tracks?.length) throw new AppError(409, "ALBUM_NEEDS_TRACK", "Album needs at least one track to be published");
    album.isPublished = true;
    await album.save();
    return safeAlbum(album);
  }
  async unpublishAlbum(actor, id) {
    if (!validId(id)) throw notFound();
    const album = await Album.findById(id);
    if (!album) throw notFound();
    await this.enforceManage(actor, album);
    if (!album.isPublished) return safeAlbum(album);
    album.isPublished = false;
    await album.save();
    return safeAlbum(album);
  }

  async updateAlbumCover(actor, id, file) {
    if (!isCloudinaryConfigured()) throw new AppError(503, "IMAGE_UPLOAD_NOT_CONFIGURED", "Image upload is not configured");
    if (!validId(id)) throw notFound();
    const album = await Album.findById(id).select("+coverPublicId");
    if (!album) throw notFound();
    await this.enforceManage(actor, album);
    const previous = album.coverPublicId;
    const uploaded = await uploadAlbumCoverBuffer(file.buffer);
    album.coverUrl = uploaded.secure_url;
    album.coverPublicId = uploaded.public_id;
    await album.save();
    if (previous) try { await deleteCloudinaryAsset(previous); } catch {}
    return safeAlbum(await Album.findById(id));
  }
  async removeAlbumCover(actor, id) {
    if (!validId(id)) throw notFound();
    const album = await Album.findById(id).select("+coverPublicId");
    if (!album) throw notFound();
    await this.enforceManage(actor, album);
    if (album.coverPublicId) try { await deleteCloudinaryAsset(album.coverPublicId); } catch {}
    album.coverUrl = undefined;
    album.coverPublicId = undefined;
    await album.save();
    return safeAlbum(await Album.findById(id));
  }
  async deleteAlbum(actor, id) {
    if (!validId(id)) throw notFound();
    const album = await Album.findById(id).select("+coverPublicId");
    if (!album) throw notFound();
    await this.enforceManage(actor, album);
    if (album.tracks?.length) throw new AppError(409, "ALBUM_HAS_TRACKS", "Album still has tracks");
    if (album.coverPublicId) try { await deleteCloudinaryAsset(album.coverPublicId); } catch {}
    await Library.updateMany({}, { $pull: { savedAlbums: album._id } });
    await Album.deleteOne({ _id: album._id });
    return { deleted: true };
  }
}
