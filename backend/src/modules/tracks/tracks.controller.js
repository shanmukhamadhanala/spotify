import { asyncHandler } from "../../middleware/asyncHandler.js";
import { TracksService } from "./tracks.service.js";

const tracksService = new TracksService();

export const tracksController = {
  list: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.listTracks(req.query) });
  }),
  getMine: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.getMyTracks(req.user, req.query) });
  }),
  create: asyncHandler(async (req, res) => {
    res.status(201).json({ success: true, data: await tracksService.createTrack(req.user, req.file, req.body) });
  }),
  getById: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.getTrack(req.params.id, req.user) });
  }),
  update: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.updateTrack(req.user, req.params.id, req.body) });
  }),
  publish: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.publishTrack(req.user, req.params.id) });
  }),
  unpublish: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.unpublishTrack(req.user, req.params.id) });
  }),
  replaceAudio: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.replaceTrackAudio(req.user, req.params.id, req.file) });
  }),
  updateCover: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.updateTrackCover(req.user, req.params.id, req.file) });
  }),
  removeCover: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.removeTrackCover(req.user, req.params.id) });
  }),
  play: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.recordPlay(req.params.id) });
  }),
  remove: asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: await tracksService.deleteTrack(req.user, req.params.id) });
  }),
};
