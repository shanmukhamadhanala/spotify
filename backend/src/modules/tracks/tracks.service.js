import mongoose from "mongoose";
import { Artist } from "../../models/Artist.js";
import { Album } from "../../models/Album.js";
import { Track } from "../../models/Track.js";
import { Library } from "../../models/Library.js";
import { Playlist } from "../../models/Playlist.js";
import { AppError } from "../../utils/AppError.js";
import {
  isCloudinaryConfigured,
  uploadTrackAudioBuffer,
  uploadTrackCoverBuffer,
  deleteAudioAsset,
  deleteCloudinaryAsset,
} from "../../config/cloudinary.js";

const validId = (id) => mongoose.isValidObjectId(id);
const notFound = () => new AppError(404, "TRACK_NOT_FOUND", "Track not found");
const positiveInt = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return max ? Math.min(n, max) : n;
};
const safeTrack = (track) => {
  const value = typeof track.toObject === "function" ? track.toObject() : { ...track };
  delete value.audioPublicId;
  delete value.coverPublicId;
  return value;
};
const parseGenres = (genres) => {
  let values = [];
  if (Array.isArray(genres)) values = genres;
  else if (typeof genres === "string") {
    try {
      const parsed = JSON.parse(genres);
      values = Array.isArray(parsed) ? parsed : genres.split(",");
    } catch {
      values = genres.split(",");
    }
  }
  return values.map((value) => String(value).trim()).filter(Boolean).slice(0, 10)
    .filter((value) => value.length <= 30);
};

export const getPublicTrackFilter = async () => {
  const artists = await Artist.find({ status: "approved" }).select("_id");
  const artistIds = artists.map((artist) => artist._id);
  const publishedAlbums = await Album.find({ isPublished: true }).select("_id");
  const albumIds = publishedAlbums.map((album) => album._id);
  return {
    isPublished: true,
    artist: { $in: artistIds },
    $or: [{ album: { $exists: false } }, { album: null }, { album: { $in: albumIds } }],
  };
};

export class TracksService {
  async canManage(actor, track) {
    if (actor.role === "admin") return true;
    if (actor.role !== "artist" || !actor.artistProfile) return false;
    const artistId = typeof track.artist === "object" && track.artist?._id
      ? track.artist._id
      : track.artist;
    if (!artistId || artistId.toString() !== actor.artistProfile.toString()) return false;
    const artist = await Artist.findById(actor.artistProfile);
    return Boolean(artist && artist.status === "approved");
  }
  async enforceManage(actor, track) {
    if (!(await this.canManage(actor, track))) throw new AppError(403, "FORBIDDEN", "You cannot manage this track");
  }
  async publicTrackFilter() {
    return getPublicTrackFilter();
  }

  async createTrack(actor, file, body) {
    if (!file) throw new AppError(400, "AUDIO_REQUIRED", "Audio file is required");
    if (!isCloudinaryConfigured()) throw new AppError(503, "AUDIO_UPLOAD_NOT_CONFIGURED", "Audio upload is not configured");

    let artist;
    if (actor.role === "admin") {
      if (!body.artistId || !validId(body.artistId)) throw new AppError(400, "ARTIST_ID_REQUIRED", "A valid artistId is required");
      artist = await Artist.findOne({ _id: body.artistId, status: "approved" });
      if (!artist) throw new AppError(404, "ARTIST_NOT_FOUND", "Approved artist not found");
    } else if (actor.role === "artist") {
      if (!actor.artistProfile) throw new AppError(403, "FORBIDDEN", "Artist profile is required");
      artist = await Artist.findOne({ _id: actor.artistProfile, status: "approved" });
      if (!artist) throw new AppError(403, "FORBIDDEN", "Approved artist profile is required");
    } else throw new AppError(403, "FORBIDDEN", "Only artists or admins can create tracks");

    let album;
    if (body.albumId) {
      if (!validId(body.albumId)) throw new AppError(400, "ALBUM_NOT_FOUND", "Invalid album id");
      album = await Album.findById(body.albumId);
      if (!album || album.artist.toString() !== artist._id.toString()) throw new AppError(400, "ALBUM_NOT_FOUND", "Album does not belong to artist");
    }

    const uploaded = await uploadTrackAudioBuffer(file.buffer);
    if (!uploaded.duration) {
      if (uploaded.public_id) try { await deleteAudioAsset(uploaded.public_id); } catch {}
      throw new AppError(400, "AUDIO_DURATION_MISSING", "Audio duration could not be determined");
    }
    let createdTrack;
    try {
      createdTrack = await Track.create({
        title: body.title,
        artist: artist._id,
        album: album?._id,
        durationSec: Math.max(1, Math.round(uploaded.duration)),
        audioUrl: uploaded.secure_url,
        audioPublicId: uploaded.public_id,
        genres: parseGenres(body.genres),
        trackNumber: body.trackNumber ? Number(body.trackNumber) : undefined,
        isPublished: false,
        playCount: 0,
      });
      if (album) await Album.updateOne({ _id: album._id }, { $addToSet: { tracks: createdTrack._id } });
      return safeTrack(createdTrack);
    } catch (error) {
      if (createdTrack?._id) try { await Track.deleteOne({ _id: createdTrack._id }); } catch {}
      if (uploaded.public_id) try { await deleteAudioAsset(uploaded.public_id); } catch {}
      throw error;
    }
  }

  async listTracks({ q, artist, album, genre, sort, page, limit }) {
    const filter = await this.publicTrackFilter();
    if (q) filter.$text = { $search: q };
    if (artist) {
      if (!validId(artist)) throw notFound();
      const approved = await Artist.exists({ _id: artist, status: "approved" });
      filter.artist = approved ? artist : { $in: [] };
    }
    if (album) {
      if (!validId(album)) throw notFound();
      const published = await Album.exists({ _id: album, isPublished: true });
      filter.$and = [
        {
          $or: [
            { album: { $exists: false } },
            { album: null },
            { album: published ? album : { $in: [] } },
          ],
        },
      ];
      filter.album = published ? album : { $in: [] };
    }
    if (genre) filter.genres = genre;
    const currentPage = positiveInt(page, 1);
    const currentLimit = positiveInt(limit, 20, 50);
    const sortOption = sort === "popular" ? { playCount: -1 } : sort === "title" ? { title: 1 } : { createdAt: -1 };
    const [tracks, total] = await Promise.all([
      Track.find(filter).populate("artist", "name isVerified").populate("album", "title coverUrl")
        .sort(sortOption).skip((currentPage - 1) * currentLimit).limit(currentLimit),
      Track.countDocuments(filter),
    ]);
    const items = tracks.map((track) => ({
      id: track._id, title: track.title, durationSec: track.durationSec, audioUrl: track.audioUrl,
      coverUrl: track.coverUrl || track.album?.coverUrl, playCount: track.playCount,
      genres: track.genres, trackNumber: track.trackNumber,
      artist: track.artist ? { id: track.artist._id, name: track.artist.name, isVerified: track.artist.isVerified } : null,
      album: track.album ? { id: track.album._id, title: track.album.title, coverUrl: track.album.coverUrl } : null,
    }));
    return { items, page: currentPage, limit: currentLimit, total, totalPages: Math.ceil(total / currentLimit) };
  }

  async getMyTracks(actor, { page, limit, album }) {
    if (actor.role === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot use mine");
    if (actor.role !== "artist" || !actor.artistProfile) throw new AppError(403, "FORBIDDEN", "Artist profile is required");
    const filter = { artist: actor.artistProfile };
    if (album) {
      if (!validId(album)) throw notFound();
      filter.album = album;
    }
    const currentPage = positiveInt(page, 1);
    const currentLimit = positiveInt(limit, 20, 50);
    const [tracks, total] = await Promise.all([
      Track.find(filter).populate("album", "title coverUrl").sort({ createdAt: -1 })
        .skip((currentPage - 1) * currentLimit).limit(currentLimit),
      Track.countDocuments(filter),
    ]);
    return { items: tracks.map(safeTrack), page: currentPage, limit: currentLimit, total, totalPages: Math.ceil(total / currentLimit) };
  }

  async getTrack(id, actor) {
    if (!validId(id)) throw notFound();
    const track = await Track.findById(id).select("-audioPublicId -coverPublicId")
      .populate("artist", "name isVerified status").populate("album", "title coverUrl isPublished");
    if (!track) throw notFound();
    const publicFilter = await this.publicTrackFilter();
    const artistApproved = track.artist?.status === "approved";
    const albumPublic = !track.album || track.album.isPublished === true;
    const isPublic = track.isPublished === true && artistApproved && albumPublic;
    const owner = actor && await this.canManage(actor, track);
    if (!isPublic && actor?.role !== "admin" && !owner) throw notFound();
    return safeTrack(track);
  }

  async updateTrack(actor, id, { title, genres, trackNumber, albumId }) {
    if (!validId(id)) throw notFound();
    const track = await Track.findById(id);
    if (!track) throw notFound();
    await this.enforceManage(actor, track);
    const oldAlbumId = track.album;
    let newAlbum;
    if (albumId !== undefined && albumId !== null && albumId !== "") {
      if (!validId(albumId)) throw new AppError(400, "ALBUM_NOT_FOUND", "Invalid album id");
      newAlbum = await Album.findById(albumId);
      if (!newAlbum || newAlbum.artist.toString() !== track.artist.toString()) throw new AppError(400, "ALBUM_NOT_FOUND", "Album does not belong to track artist");
    }
    if (title !== undefined) track.title = title;
    if (genres !== undefined) track.genres = parseGenres(genres);
    if (trackNumber !== undefined) track.trackNumber = Number(trackNumber);
    if (albumId === null || albumId === "") track.album = undefined;
    else if (albumId !== undefined) track.album = newAlbum._id;
    await track.save();
    if (oldAlbumId && oldAlbumId.toString() !== (track.album?.toString() ?? "")) await Album.updateOne({ _id: oldAlbumId }, { $pull: { tracks: track._id } });
    if (track.album) await Album.updateOne({ _id: track.album }, { $addToSet: { tracks: track._id } });
    return safeTrack(track);
  }

  async replaceTrackAudio(actor, id, file) {
    if (!isCloudinaryConfigured()) throw new AppError(503, "AUDIO_UPLOAD_NOT_CONFIGURED", "Audio upload is not configured");
    if (!validId(id)) throw notFound();
    const track = await Track.findById(id).select("+audioPublicId");
    if (!track) throw notFound();
    await this.enforceManage(actor, track);
    if (!file) throw new AppError(400, "AUDIO_REQUIRED", "Audio file is required");
    const uploaded = await uploadTrackAudioBuffer(file.buffer);
    if (!uploaded.duration) {
      if (uploaded.public_id) try { await deleteAudioAsset(uploaded.public_id); } catch {}
      throw new AppError(400, "AUDIO_DURATION_MISSING", "Audio duration could not be determined");
    }
    const old = track.audioPublicId;
    try {
      track.audioUrl = uploaded.secure_url;
      track.audioPublicId = uploaded.public_id;
      track.durationSec = Math.max(1, Math.round(uploaded.duration));
      await track.save();
    } catch (error) {
      if (uploaded.public_id) try { await deleteAudioAsset(uploaded.public_id); } catch {}
      throw error;
    }
    if (old) try { await deleteAudioAsset(old); } catch {}
    return safeTrack(await Track.findById(id));
  }

  async updateTrackCover(actor, id, file) {
    if (!isCloudinaryConfigured()) throw new AppError(503, "IMAGE_UPLOAD_NOT_CONFIGURED", "Image upload is not configured");
    if (!validId(id)) throw notFound();
    const track = await Track.findById(id).select("+coverPublicId");
    if (!track) throw notFound();
    await this.enforceManage(actor, track);
    if (!file) throw new AppError(400, "COVER_REQUIRED", "Cover file is required");
    const uploaded = await uploadTrackCoverBuffer(file.buffer);
    const old = track.coverPublicId;
    try {
      track.coverUrl = uploaded.secure_url;
      track.coverPublicId = uploaded.public_id;
      await track.save();
    } catch (error) {
      if (uploaded.public_id) try { await deleteCloudinaryAsset(uploaded.public_id); } catch {}
      throw error;
    }
    if (old) try { await deleteCloudinaryAsset(old); } catch {}
    return safeTrack(await Track.findById(id));
  }

  async removeTrackCover(actor, id) {
    if (!validId(id)) throw notFound();
    const track = await Track.findById(id).select("+coverPublicId");
    if (!track) throw notFound();
    await this.enforceManage(actor, track);
    if (track.coverPublicId) try { await deleteCloudinaryAsset(track.coverPublicId); } catch {}
    track.coverUrl = undefined;
    track.coverPublicId = undefined;
    await track.save();
    return safeTrack(await Track.findById(id));
  }

  async publishTrack(actor, id) {
    if (!validId(id)) throw notFound();
    const track = await Track.findById(id);
    if (!track) throw notFound();
    await this.enforceManage(actor, track);
    if (track.isPublished) return safeTrack(track);
    const artist = await Artist.findById(track.artist);
    if (!artist || artist.status !== "approved" || !track.audioUrl) throw new AppError(409, "TRACK_PUBLISH_NOT_ALLOWED", "Track cannot be published");
    track.isPublished = true;
    await track.save();
    return safeTrack(track);
  }
  async unpublishTrack(actor, id) {
    if (!validId(id)) throw notFound();
    const track = await Track.findById(id);
    if (!track) throw notFound();
    await this.enforceManage(actor, track);
    if (!track.isPublished) return safeTrack(track);
    track.isPublished = false;
    await track.save();
    return safeTrack(track);
  }
  async recordPlay(id) {
    if (!validId(id)) throw notFound();
    const filter = await this.publicTrackFilter();
    const track = await Track.findOne({ _id: id, ...filter }).select("_id playCount");
    if (!track) throw notFound();
    const updated = await Track.findByIdAndUpdate(id, { $inc: { playCount: 1 } }, { new: true }).select("_id playCount");
    return { id: updated._id, playCount: updated.playCount };
  }
  async deleteTrack(actor, id) {
    if (!validId(id)) throw notFound();
    const track = await Track.findById(id).select("+audioPublicId +coverPublicId");
    if (!track) throw notFound();
    await this.enforceManage(actor, track);
    if (track.audioPublicId) try { await deleteAudioAsset(track.audioPublicId); } catch {}
    if (track.coverPublicId) try { await deleteCloudinaryAsset(track.coverPublicId); } catch {}
    if (track.album) await Album.updateOne({ _id: track.album }, { $pull: { tracks: track._id } });
    await Library.updateMany({}, { $pull: { likedTracks: track._id, recentlyPlayed: { track: track._id } } });
    await Playlist.updateMany({}, { $pull: { tracks: { track: track._id } } });
    await Track.deleteOne({ _id: track._id });
    return { deleted: true };
  }
}
