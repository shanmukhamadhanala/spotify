import { Router } from "express";
import rateLimit from "express-rate-limit";
import { body, param, query } from "express-validator";
import mongoose from "mongoose";
import { authenticate } from "../../middleware/authenticate.js";
import { optionalAuthenticate } from "../../middleware/optionalAuthenticate.js";
import { uploadImage } from "../../middleware/upload.js";
import { validate } from "../../middleware/validate.js";
import { AppError } from "../../utils/AppError.js";
import { playlistsController } from "./playlists.controller.js";

const router = Router();
const createLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false });
const coverLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false });
const validObjectIdParam = (name) => param(name).custom((value) => {
  if (!mongoose.isValidObjectId(value)) throw new Error(`Invalid ${name}`);
  return true;
});

router.get("/mine", authenticate, query("page").optional().isInt({ min: 1 }), query("limit").optional().isInt({ min: 1 }), validate, playlistsController.getMine);
router.post("/", createLimiter, authenticate,
  body("name").isString().trim().isLength({ min: 1, max: 100 }),
  body("description").optional().isString().isLength({ max: 300 }),
  body("isPublic").optional().isBoolean(),
  validate,
  playlistsController.create,
);

router.get("/", query("q").optional().isLength({ max: 100 }), query("owner").optional().isMongoId(),
  query("page").optional().isInt({ min: 1 }), query("limit").optional().isInt({ min: 1 }),
  query("sort").optional().isIn(["newest", "oldest", "name"]),
  validate, playlistsController.list);

router.put("/:id/cover", coverLimiter, authenticate, uploadImage("cover"), validObjectIdParam("id"), validate, playlistsController.updateCover);
router.delete("/:id/cover", authenticate, validObjectIdParam("id"), validate, playlistsController.removeCover);
router.put("/:id/tracks/order", authenticate, validObjectIdParam("id"),
  body("trackIds").isArray({ max: 500 }).withMessage("trackIds must be an array"),
  body("trackIds.*").isMongoId(),
  validate, playlistsController.reorder);
router.post("/:id/tracks", authenticate, validObjectIdParam("id"), body("trackId").isMongoId(), validate, playlistsController.addTrack);
router.delete("/:id/tracks/:trackId", authenticate, validObjectIdParam("id"), validObjectIdParam("trackId"), validate, playlistsController.removeTrack);
router.patch("/:id", authenticate, validObjectIdParam("id"),
  body("name").optional().isString().trim().isLength({ min: 1, max: 100 }),
  body("description").optional().isString().isLength({ max: 300 }),
  body("isPublic").optional().isBoolean(),
  validate, playlistsController.update);
router.delete("/:id", authenticate, validObjectIdParam("id"), validate, playlistsController.remove);
router.get("/:id", optionalAuthenticate, playlistsController.getById);

export default router;
