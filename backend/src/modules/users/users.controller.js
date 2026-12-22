import { asyncHandler } from "../../middleware/asyncHandler.js";
import { UsersService } from "./users.service.js";

const usersService = new UsersService();

export const usersController = {
  getMe: asyncHandler(async (req, res) => {
    const result = await usersService.getProfile(req.user._id);
    res.status(200).json({ success: true, data: result });
  }),
  updateMe: asyncHandler(async (req, res) => {
    const result = await usersService.updateProfile(req.user._id, req.body);
    res.status(200).json({ success: true, data: result });
  }),
  changePassword: asyncHandler(async (req, res) => {
    const result = await usersService.changePassword(req.user._id, req.body);
    res.status(200).json({ success: true, data: result });
  }),
  updateAvatar: asyncHandler(async (req, res) => {
    const result = await usersService.updateAvatar(req.user._id, req.file);
    res.status(200).json({ success: true, data: result });
  }),
  removeAvatar: asyncHandler(async (req, res) => {
    const result = await usersService.removeAvatar(req.user._id);
    res.status(200).json({ success: true, data: result });
  }),
  deleteMe: asyncHandler(async (req, res) => {
    const result = await usersService.deleteAccount(req.user._id, req.body);
    res.status(200).json({ success: true, data: result });
  }),
  getById: asyncHandler(async (req, res) => {
    const result = await usersService.getPublicProfile(req.params.id);
    res.status(200).json({ success: true, data: result });
  }),
};
