import { Router } from "express";
import rateLimit from "express-rate-limit";
import { body, param, query } from "express-validator";
import mongoose from "mongoose";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { uploadImage } from "../../middleware/upload.js";
import { validate } from "../../middleware/validate.js";
import { AppError } from "../../utils/AppError.js";
import { artistsController } from "./artists.controller.js";

const router = Router();

const applicationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({
      success: false,
      error: { code: "TOO_MANY_REQUESTS", message: "Too many requests" },
    }),
});

const artistBodyRules = [
  body("name").isString().trim().isLength({ min: 1, max: 100 }),
  body("bio").optional().isString().isLength({ max: 1000 }),
  body("genres").optional().isArray({ max: 10 }),
  body("genres.*").optional().isString().trim().isLength({ min: 1, max: 30 }),
];

const idRule = (name = "id") =>
  param(name).custom((value) => {
    if (!mongoose.isValidObjectId(value)) throw new Error("Invalid artist id");
    return true;
  });

const paginationRules = [
  query("page").optional().isInt({ min: 1 }),
  query("limit").optional().isInt({ min: 1 }),
];

router.post(
  "/apply",
  applicationLimiter,
  authenticate,
  authorize("user"),
  artistBodyRules,
  validate,
  artistsController.applyForArtist,
);
router.get("/me", authenticate, artistsController.getMyArtistProfile);
router.get("/applications", authenticate, authorize("admin"), paginationRules, validate, artistsController.listApplications);

router.get("/", paginationRules, validate, artistsController.list);
router.get("/:id/albums", paginationRules, validate, artistsController.getAlbums);
router.get("/:id/top-tracks", query("limit").optional().isInt({ min: 1 }), validate, artistsController.getTopTracks);
router.get("/:artistId/tracks", param("artistId").custom((value) => {
  if (!mongoose.isValidObjectId(value)) throw new Error("Invalid artist id");
  return true;
}), query("limit").optional().isInt({ min: 1 }), validate, artistsController.getTopTracks);

router.post("/", authenticate, authorize("admin"), artistBodyRules, validate, artistsController.create);
router.patch("/:id/approve", authenticate, authorize("admin"), idRule(), validate, artistsController.approve);
router.patch(
  "/:id/reject",
  authenticate,
  authorize("admin"),
  idRule(),
  body("reason").optional().isString().isLength({ max: 300 }),
  validate,
  artistsController.reject,
);
router.delete("/:id", authenticate, authorize("admin"), idRule(), validate, artistsController.remove);

router.patch("/:id", authenticate, idRule(), artistBodyRules, validate, artistsController.update);
router.put("/:id/image", authenticate, idRule(), validate, uploadImage("image"), artistsController.updateImage);
router.delete("/:id/image", authenticate, idRule(), validate, artistsController.removeImage);
router.get("/:id", artistsController.getById);

export default router;
