import { asyncHandler } from "../../middleware/asyncHandler.js";
import { AlbumsService } from "./albums.service.js";

const albumsService = new AlbumsService();

export const albumsController = {
  list: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await albumsService.listAlbums(req.query) });
  }),
  getMine: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await albumsService.getMyAlbums(req.user, req.query) });
  }),
  create: asyncHandler(async (req, res) => {
    res.status(201).json({ success: true, data: await albumsService.createAlbum(req.user, req.body) });
  }),
  getById: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await albumsService.getAlbum(req.params.id, req.user) });
  }),
  getTracks: asyncHandler(async (req, res) => {
    const album = await albumsService.getAlbum(req.params.albumId, req.user);
    res.status(200).json({ success: true, data: album.tracks });
  }),
  update: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await albumsService.updateAlbum(req.user, req.params.id, req.body) });
  }),
  publish: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await albumsService.publishAlbum(req.user, req.params.id) });
  }),
  unpublish: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await albumsService.unpublishAlbum(req.user, req.params.id) });
  }),
  updateCover: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await albumsService.updateAlbumCover(req.user, req.params.id, req.file) });
  }),
  removeCover: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await albumsService.removeAlbumCover(req.user, req.params.id) });
  }),
  remove: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await albumsService.deleteAlbum(req.user, req.params.id) });
  }),
};
