import { Router } from "express";
import rateLimit from "express-rate-limit";
import { body, param, query } from "express-validator";
import mongoose from "mongoose";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { optionalAuthenticate } from "../../middleware/optionalAuthenticate.js";
import { uploadImage } from "../../middleware/upload.js";
import { validate } from "../../middleware/validate.js";
import { AppError } from "../../utils/AppError.js";
import { albumsController } from "./albums.controller.js";

const router = Router();

const coverLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({
      success: false,
      error: { code: "TOO_MANY_REQUESTS", message: "Too many requests" },
    }),
});

const idParam = param("id").custom((value) => {
  if (!mongoose.isValidObjectId(value)) throw new Error("Invalid album id");
  return true;
});
const albumBodyRules = [
  body("title").optional().isString().trim().isLength({ min: 1, max: 150 }),
  body("description").optional().isString().isLength({ max: 1000 }),
  body("genre").optional().isString().isLength({ max: 50 }),
  body("type").optional().isIn(["album", "single", "ep"]),
  body("releaseDate").optional().isISO8601(),
];
const createRules = [
  body("title").isString().trim().isLength({ min: 1, max: 150 }),
  body("description").optional().isString().isLength({ max: 1000 }),
  body("genre").optional().isString().isLength({ max: 50 }),
  body("type").optional().isIn(["album", "single", "ep"]),
  body("releaseDate").optional().isISO8601(),
];
const paginationRules = [
  query("page").optional().isInt({ min: 1 }),
  query("limit").optional().isInt({ min: 1 }),
];

router.get("/mine", authenticate, authorize("artist"), paginationRules, validate, albumsController.getMine);
router.get("/", query("q").optional().isLength({ max: 100 }), paginationRules, validate, albumsController.list);
router.post("/", authenticate, authorize("artist", "admin"), createRules, validate, albumsController.create);

router.patch("/:id/publish", authenticate, idParam, validate, albumsController.publish);
router.patch("/:id/unpublish", authenticate, idParam, validate, albumsController.unpublish);
router.put("/:id/cover", coverLimiter, authenticate, idParam, validate, uploadImage("cover"), albumsController.updateCover);
router.delete("/:id/cover", coverLimiter, authenticate, idParam, validate, albumsController.removeCover);
router.patch("/:id", authenticate, idParam, albumBodyRules, validate, albumsController.update);
router.delete("/:id", authenticate, idParam, validate, albumsController.remove);

router.get("/:albumId/tracks", optionalAuthenticate, albumsController.getTracks);
router.get("/:id", optionalAuthenticate, albumsController.getById);

export default router;
