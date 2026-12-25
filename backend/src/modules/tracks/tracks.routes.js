import { Router } from "express";
import rateLimit from "express-rate-limit";
import { body, param, query } from "express-validator";
import mongoose from "mongoose";
import { authenticate } from "../../middleware/authenticate.js";
import { optionalAuthenticate } from "../../middleware/optionalAuthenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { uploadAudio, uploadImage } from "../../middleware/upload.js";
import { validate } from "../../middleware/validate.js";
import { AppError } from "../../utils/AppError.js";
import { tracksController } from "./tracks.controller.js";

const router = Router();
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const playLimiter = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false });
const idParam = param("id").custom((value) => {
  if (!mongoose.isValidObjectId(value)) throw new Error("Invalid track id");
  return true;
});

router.get("/mine", authenticate, authorize("artist"), query("page").optional().isInt({ min: 1 }), query("limit").optional().isInt({ min: 1 }), validate, tracksController.getMine);
router.post("/",
  uploadLimiter,
  authenticate,
  authorize("artist", "admin"),
  uploadAudio("audio"),
  body("title").isString().trim().isLength({ min: 1, max: 150 }),
  body("trackNumber").optional().isInt({ min: 1 }),
  body("albumId").optional().isMongoId(),
  body("artistId").optional().isMongoId(),
  validate,
  tracksController.create,
);

router.patch("/:id/publish", authenticate, idParam, validate, tracksController.publish);
router.patch("/:id/unpublish", authenticate, idParam, validate, tracksController.unpublish);
router.put("/:id/audio", uploadLimiter, authenticate, idParam, uploadAudio("audio"), validate, tracksController.replaceAudio);
router.put("/:id/cover", uploadLimiter, authenticate, idParam, uploadImage("cover"), validate, tracksController.updateCover);
router.delete("/:id/cover", authenticate, idParam, validate, tracksController.removeCover);
router.patch("/:id", authenticate, idParam, body("title").optional().isString().trim().isLength({ min: 1, max: 150 }),
  body("trackNumber").optional().isInt({ min: 1 }),
  body("albumId").optional({ nullable: true }).custom((value) => value === null || mongoose.isValidObjectId(value)),
  validate, tracksController.update);
router.delete("/:id", authenticate, idParam, validate, tracksController.remove);
router.post("/:id/play", playLimiter, idParam, validate, tracksController.play);

router.get("/", (req, _res, next) => {
  for (const field of ["artist", "album"]) {
    if (req.query[field] && !mongoose.isValidObjectId(req.query[field])) {
      next(new AppError(400, "INVALID_OBJECT_ID", `Invalid ${field} id`));
      return;
    }
  }
  next();
}, query("q").optional().isLength({ max: 100 }), query("page").optional().isInt({ min: 1 }),
  query("limit").optional().isInt({ min: 1 }),
  query("sort").optional().isIn(["newest", "popular", "title"]),
  validate,
  optionalAuthenticate,
  tracksController.list);
router.get("/:id", optionalAuthenticate, tracksController.getById);

export default router;
