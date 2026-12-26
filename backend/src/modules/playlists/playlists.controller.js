import { asyncHandler } from "../../middleware/asyncHandler.js";
import { PlaylistsService } from "./playlists.service.js";

const playlistsService = new PlaylistsService();

export const playlistsController = {
  list: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await playlistsService.listPlaylists(req.query) });
  }),
  getMine: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await playlistsService.getMyPlaylists(req.user, req.query) });
  }),
  create: asyncHandler(async (req, res) => {
    res.status(201).json({ success: true, data: await playlistsService.createPlaylist(req.user, req.body) });
  }),
  getById: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await playlistsService.getPlaylist(req.params.id, req.user) });
  }),
  update: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await playlistsService.updatePlaylist(req.user, req.params.id, req.body) });
  }),
  addTrack: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await playlistsService.addTrack(req.user, req.params.id, req.body) });
  }),
  removeTrack: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await playlistsService.removeTrack(req.user, req.params.id, req.params.trackId) });
  }),
  reorder: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await playlistsService.reorderTracks(req.user, req.params.id, req.body) });
  }),
  updateCover: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await playlistsService.updatePlaylistCover(req.user, req.params.id, req.file) });
  }),
  removeCover: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await playlistsService.removePlaylistCover(req.user, req.params.id) });
  }),
  remove: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await playlistsService.deletePlaylist(req.user, req.params.id) });
  }),
};
