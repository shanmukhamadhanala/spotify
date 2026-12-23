import { asyncHandler } from "../../middleware/asyncHandler.js";
import { ArtistsService } from "./artists.service.js";

const artistsService = new ArtistsService();

export const artistsController = {
  applyForArtist: asyncHandler(async (req, res) => {
    res.status(201).json({ success: true, data: await artistsService.applyForArtist(req.user._id, req.body) });
  }),
  getMyArtistProfile: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.getMyArtistProfile(req.user._id) });
  }),
  list: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.listArtists(req.query) });
  }),
  getById: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.getArtist(req.params.id ?? req.params.artistId) });
  }),
  getAlbums: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.getArtistAlbums(req.params.id ?? req.params.artistId, req.query) });
  }),
  getTopTracks: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.getTopTracks(req.params.id ?? req.params.artistId, req.query) });
  }),
  update: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.updateArtist(req.user, req.params.id, req.body) });
  }),
  updateImage: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.updateArtistImage(req.user, req.params.id, req.file) });
  }),
  removeImage: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.removeArtistImage(req.user, req.params.id) });
  }),
  create: asyncHandler(async (req, res) => {
    res.status(201).json({ success: true, data: await artistsService.adminCreateArtist(req.body) });
  }),
  listApplications: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.listApplications(req.query) });
  }),
  approve: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.approveApplication(req.params.id) });
  }),
  reject: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.rejectApplication(req.params.id, req.body) });
  }),
  remove: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await artistsService.deleteArtist(req.params.id) });
  }),
};
