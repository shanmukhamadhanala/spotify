import mongoose from "mongoose";
import { Playlist } from "../../models/Playlist.js";
import { User } from "../../models/User.js";
import { Track } from "../../models/Track.js";
import { AppError } from "../../utils/AppError.js";
import { getPublicTrackFilter } from "../tracks/tracks.service.js";
import {
  isCloudinaryConfigured,
  uploadPlaylistCoverBuffer,
  deleteCloudinaryAsset,
} from "../../config/cloudinary.js";

const validId = (id) => mongoose.isValidObjectId(id);
const notFound = () => new AppError(404, "PLAYLIST_NOT_FOUND", "Playlist not found");
const forbidden = () => new AppError(403, "FORBIDDEN", "You cannot manage this playlist");
const positiveInt = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return max ? Math.min(n, max) : n;
};
const safePlaylist = (playlist) => {
  const value = typeof playlist.toObject === "function" ? playlist.toObject() : { ...playlist };
  delete value.coverPublicId;
  return value;
};

export class PlaylistsService {
  async visibleTrackEntries(entries, actor) {
    if (!entries.length) return [];
    const ids = entries.map((entry) => entry.track?._id ?? entry.track);
    if (actor?.role === "admin") {
      const tracks = await Track.find({ _id: { $in: ids } })
        .populate("artist", "name isVerified")
        .populate("album", "title coverUrl");
      const byId = new Map(tracks.map((track) => [track._id.toString(), track]));
      return entries.filter((entry) => byId.has((entry.track?._id ?? entry.track).toString()))
        .map((entry) => ({ entry, track: byId.get((entry.track?._id ?? entry.track).toString()) }));
    }
    const filter = await getPublicTrackFilter();
    const tracks = await Track.find({ _id: { $in: ids }, ...filter })
      .populate("artist", "name isVerified")
      .populate("album", "title coverUrl");
    const byId = new Map(tracks.map((track) => [track._id.toString(), track]));
    return entries.filter((entry) => byId.has((entry.track?._id ?? entry.track).toString()))
      .map((entry) => ({ entry, track: byId.get((entry.track?._id ?? entry.track).toString()) }));
  }

  trackShape(entry, track) {
    return {
      id: track._id,
      title: track.title,
      durationSec: track.durationSec,
      audioUrl: track.audioUrl,
      coverUrl: track.coverUrl || track.album?.coverUrl,
      playCount: track.playCount,
      genres: track.genres,
      artist: track.artist ? { id: track.artist._id, name: track.artist.name, isVerified: track.artist.isVerified } : null,
      album: track.album ? { id: track.album._id, title: track.album.title, coverUrl: track.album.coverUrl } : null,
      addedAt: entry.addedAt,
    };
  }

  async canView(playlist, owner, actor) {
    if (actor?.role === "admin") return true;
    const ownerId = playlist.owner?._id ? playlist.owner._id : playlist.owner;
    if (actor && ownerId.toString() === actor._id.toString()) return true;
    return playlist.isPublic && Boolean(owner?.isActive);
  }

  async createPlaylist(actor, { name, description, isPublic }) {
    if (await Playlist.countDocuments({ owner: actor._id }) >= 100) {
      throw new AppError(409, "PLAYLIST_LIMIT", "User playlist limit reached");
    }
    const playlist = await Playlist.create({
      name,
      description,
      isPublic: isPublic ?? true,
      owner: actor._id,
      tracks: [],
    });
    return safePlaylist(playlist);
  }

  async listPlaylists({ q, owner, page, limit, sort }) {
    const filter = { isPublic: true };
    if (q) filter.$text = { $search: q };
    if (owner) {
      if (!validId(owner)) throw notFound();
      filter.owner = owner;
    }
    const activeOwners = await User.find({ isActive: true }).select("_id");
    const activeOwnerIds = activeOwners.map((u) => u._id);
    if (owner) {
      filter.owner = activeOwnerIds.some((id) => id.toString() === owner) ? owner : { $in: [] };
    } else {
      filter.owner = { $in: activeOwnerIds };
    }
    const currentPage = positiveInt(page, 1);
    const currentLimit = positiveInt(limit, 20, 50);
    const sortOption = sort === "oldest" ? { createdAt: 1 } : sort === "name" ? { name: 1 } : { createdAt: -1 };
    const [playlists, total] = await Promise.all([
      Playlist.find(filter).populate("owner", "name avatarUrl").sort(sortOption)
        .skip((currentPage - 1) * currentLimit).limit(currentLimit),
      Playlist.countDocuments(filter),
    ]);
    const items = [];
    for (const playlist of playlists) {
      const visible = await this.visibleTrackEntries(playlist.tracks, null);
      items.push({
        id: playlist._id,
        name: playlist.name,
        description: playlist.description,
        coverUrl: playlist.coverUrl,
        trackCount: visible.length,
        owner: playlist.owner ? { id: playlist.owner._id, name: playlist.owner.name, avatarUrl: playlist.owner.avatarUrl } : null,
      });
    }
    return { items, page: currentPage, limit: currentLimit, total, totalPages: Math.ceil(total / currentLimit) };
  }

  async getMyPlaylists(actor, { page, limit }) {
    const currentPage = positiveInt(page, 1);
    const currentLimit = positiveInt(limit, 20, 50);
    const filter = { owner: actor._id };
    const [items, total] = await Promise.all([
      Playlist.find(filter).sort({ createdAt: -1 }).skip((currentPage - 1) * currentLimit).limit(currentLimit),
      Playlist.countDocuments(filter),
    ]);
    const result = [];
    for (const playlist of items) {
      const visible = await this.visibleTrackEntries(playlist.tracks, actor);
      result.push({
        id: playlist._id,
        name: playlist.name,
        description: playlist.description,
        coverUrl: playlist.coverUrl,
        trackCount: visible.length,
        isPublic: playlist.isPublic,
      });
    }
    return { items: result, page: currentPage, limit: currentLimit, total, totalPages: Math.ceil(total / currentLimit) };
  }

  async getPlaylist(id, actor) {
    if (!validId(id)) throw notFound();
    const playlist = await Playlist.findById(id).select("-coverPublicId").populate("owner", "name avatarUrl isActive");
    if (!playlist) throw notFound();
    if (!(await this.canView(playlist, playlist.owner, actor))) throw notFound();
    const visible = await this.visibleTrackEntries(playlist.tracks, actor);
    const tracks = visible.map(({ entry, track }) => this.trackShape(entry, track));
    const coverUrl = playlist.coverUrl || tracks[0]?.coverUrl;
    return {
      id: playlist._id, name: playlist.name, description: playlist.description, coverUrl, isPublic: playlist.isPublic,
      owner: { id: playlist.owner._id, name: playlist.owner.name, avatarUrl: playlist.owner.avatarUrl },
      trackCount: tracks.length,
      totalDurationSec: tracks.reduce((sum, track) => sum + (track.durationSec || 0), 0),
      createdAt: playlist.createdAt, updatedAt: playlist.updatedAt, tracks,
    };
  }

  async requireOwner(actor, playlist) {
    if (playlist.owner.toString() !== actor._id.toString()) throw forbidden();
  }
  async requireViewForWrite(id, actor) {
    if (!validId(id)) throw notFound();
    const playlist = await Playlist.findById(id).populate("owner", "isActive");
    if (!playlist) throw notFound();
    if (!(await this.canView(playlist, playlist.owner, actor))) throw notFound();
    const ownerId = playlist.owner?._id ? playlist.owner._id : playlist.owner;
    if (ownerId.toString() !== actor._id.toString()) throw forbidden();
    return playlist;
  }

  async updatePlaylist(actor, id, { name, description, isPublic }) {
    const playlist = await this.requireViewForWrite(id, actor);
    if (name !== undefined) playlist.name = name;
    if (description !== undefined) playlist.description = description;
    if (isPublic !== undefined) playlist.isPublic = isPublic;
    await playlist.save();
    return safePlaylist(playlist);
  }

  async addTrack(actor, id, { trackId }) {
    const playlist = await this.requireViewForWrite(id, actor);
    if (!validId(trackId)) throw new AppError(404, "TRACK_NOT_FOUND", "Track not found");
    const filter = await getPublicTrackFilter();
    if (!(await Track.exists({ _id: trackId, ...filter }))) {
      throw new AppError(404, "TRACK_NOT_FOUND", "Track not found");
    }
    if (playlist.tracks.length >= 500) throw new AppError(409, "PLAYLIST_TRACK_LIMIT", "Playlist track limit reached");
    if (playlist.tracks.some((entry) => entry.track.toString() === trackId)) throw new AppError(409, "TRACK_ALREADY_IN_PLAYLIST", "Track already in playlist");
    const updated = await Playlist.updateOne(
      { _id: playlist._id, "tracks.track": { $ne: trackId } },
      { $push: { tracks: { track: trackId, addedAt: new Date() } } },
    );
    if (updated.matchedCount === 0) throw new AppError(409, "TRACK_ALREADY_IN_PLAYLIST", "Track already in playlist");
    return safePlaylist(await Playlist.findById(playlist._id));
  }

  async removeTrack(actor, id, trackId) {
    const playlist = await this.requireViewForWrite(id, actor);
    if (!validId(trackId) || !playlist.tracks.some((entry) => entry.track.toString() === trackId)) {
      throw new AppError(404, "TRACK_NOT_FOUND", "Track not found");
    }
    await Playlist.updateOne({ _id: playlist._id }, { $pull: { tracks: { track: trackId } } });
    return safePlaylist(await Playlist.findById(playlist._id));
  }

  async reorderTracks(actor, id, { trackIds }) {
    const playlist = await this.requireViewForWrite(id, actor);
    const visible = await this.visibleTrackEntries(playlist.tracks, actor);
    const visibleIds = visible.map(({ entry }) => (entry.track?._id ?? entry.track).toString());
    if (!Array.isArray(trackIds) || trackIds.length !== visibleIds.length ||
      new Set(trackIds).size !== trackIds.length ||
      trackIds.some((trackId) => !validId(trackId)) ||
      [...trackIds].sort().join() !== [...visibleIds].sort().join()) {
      throw new AppError(400, "INVALID_TRACK_ORDER", "trackIds must exactly match visible tracks");
    }
    const visibleSet = new Set(visibleIds);
    const hiddenEntries = playlist.tracks.filter((entry) => !visibleSet.has(entry.track.toString()));
    const byId = new Map(playlist.tracks.map((entry) => [entry.track.toString(), entry]));
    playlist.tracks = [
      ...trackIds.map((trackId) => byId.get(trackId)),
      ...hiddenEntries,
    ];
    await playlist.save();
    return safePlaylist(playlist);
  }

  async updatePlaylistCover(actor, id, file) {
    if (!isCloudinaryConfigured()) throw new AppError(503, "IMAGE_UPLOAD_NOT_CONFIGURED", "Image upload is not configured");
    const playlist = await this.requireViewForWrite(id, actor);
    if (!file) throw new AppError(400, "COVER_REQUIRED", "Cover file is required");
    const withPublicId = await Playlist.findById(id).select("+coverPublicId");
    const previous = withPublicId.coverPublicId;
    const uploaded = await uploadPlaylistCoverBuffer(file.buffer);
    playlist.coverUrl = uploaded.secure_url;
    playlist.coverPublicId = uploaded.public_id;
    await playlist.save();
    if (previous) try { await deleteCloudinaryAsset(previous); } catch {}
    return safePlaylist(await Playlist.findById(id));
  }
  async removePlaylistCover(actor, id) {
    const playlist = await this.requireViewForWrite(id, actor);
    const withPublicId = await Playlist.findById(id).select("+coverPublicId");
    if (withPublicId.coverPublicId) try { await deleteCloudinaryAsset(withPublicId.coverPublicId); } catch {}
    playlist.coverUrl = undefined;
    playlist.coverPublicId = undefined;
    await playlist.save();
    return safePlaylist(await Playlist.findById(id));
  }
  async deletePlaylist(actor, id) {
    if (!validId(id)) throw notFound();
    if (actor.role !== "admin") {
      const playlistForView = await Playlist.findById(id).populate("owner", "isActive");
      if (!playlistForView) throw notFound();
      if (!(await this.canView(playlistForView, playlistForView.owner, actor))) throw notFound();
      const ownerId = playlistForView.owner?._id ? playlistForView.owner._id : playlistForView.owner;
      if (ownerId.toString() !== actor._id.toString()) throw forbidden();
    }
    const playlist = await Playlist.findById(id).select("+coverPublicId");
    if (!playlist) throw notFound();
    const ownerId = playlist.owner;
    if (playlist.coverPublicId) try { await deleteCloudinaryAsset(playlist.coverPublicId); } catch {}
    await Playlist.deleteOne({ _id: playlist._id });
    return { deleted: true };
  }
}
