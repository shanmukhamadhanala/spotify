import { Router } from "express";
import rateLimit from "express-rate-limit";
import { body } from "express-validator";
import mongoose from "mongoose";
import { authenticate } from "../../middleware/authenticate.js";
import { uploadAvatar } from "../../middleware/upload.js";
import { validate } from "../../middleware/validate.js";
import { usersController } from "./users.controller.js";
import { AppError } from "../../utils/AppError.js";

const router = Router();

const sensitiveActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({
      success: false,
      error: {
        code: "TOO_MANY_REQUESTS",
        message: "Too many requests",
      },
    }),
});

const nameRules = [
  body("name")
    .isString()
    .withMessage("Name must be a string")
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage("Name must be between 2 and 50 characters"),
];

const passwordChangeRules = [
  body("currentPassword")
    .isString()
    .withMessage("Current password must be a string")
    .notEmpty()
    .withMessage("Current password is required"),
  body("newPassword")
    .isString()
    .withMessage("New password must be a string")
    .isLength({ min: 8 })
    .withMessage("New password must be at least 8 characters")
    .matches(/[A-Za-z]/)
    .withMessage("New password must contain at least one letter")
    .matches(/[0-9]/)
    .withMessage("New password must contain at least one number"),
];

const deleteRules = [
  body("password")
    .isString()
    .withMessage("Password must be a string")
    .notEmpty()
    .withMessage("Password is required"),
];

router.get("/me", authenticate, usersController.getMe);
router.patch("/me", authenticate, nameRules, validate, usersController.updateMe);
router.patch(
  "/me/password",
  sensitiveActionLimiter,
  authenticate,
  passwordChangeRules,
  validate,
  usersController.changePassword,
);
router.put(
  "/me/avatar",
  authenticate,
  uploadAvatar,
  usersController.updateAvatar,
);
router.delete("/me/avatar", authenticate, usersController.removeAvatar);
router.delete(
  "/me",
  sensitiveActionLimiter,
  authenticate,
  deleteRules,
  validate,
  usersController.deleteMe,
);
router.get(
  "/:id",
  (req, _res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      next(new AppError(404, "USER_NOT_FOUND", "User not found"));
      return;
    }
    next();
  },
  usersController.getById,
);

export default router;
