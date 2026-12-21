import { asyncHandler } from "../../middleware/asyncHandler.js";
import { AuthService } from "./auth.service.js";

const authService = new AuthService();

export const authController = {
  register: asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    res.status(201).json({ success: true, data: result });
  }),
  login: asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    res.status(200).json({ success: true, data: result });
  }),
  refresh: asyncHandler(async (req, res) => {
    const result = await authService.refresh(req.body);
    res.status(200).json({ success: true, data: result });
  }),
  logout: asyncHandler(async (req, res) => {
    await authService.logout(req.user._id);
    res.status(200).json({ success: true, data: { loggedOut: true } });
  }),
  getMe: asyncHandler(async (req, res) => {
    const result = await authService.getMe(req.user._id);
    res.status(200).json({ success: true, data: result });
  }),
};
