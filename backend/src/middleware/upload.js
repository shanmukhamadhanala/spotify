import multer from "multer";
import { AppError } from "../utils/AppError.js";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) {
      callback(
        new AppError(
          400,
          "INVALID_AVATAR_TYPE",
          "Avatar must be a JPEG, PNG, or WebP image",
        ),
      );
      return;
    }
    callback(null, true);
  },
});

const avatarUpload = upload.single("avatar");

export const uploadAvatar = (req, res, next) => {
  avatarUpload(req, res, (error) => {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    if (error?.code === "LIMIT_FILE_SIZE") {
      next(new AppError(400, "AVATAR_TOO_LARGE", "Avatar must be 2 MB or less"));
      return;
    }
    if (error instanceof multer.MulterError) {
      next(new AppError(400, "AVATAR_UPLOAD_ERROR", error.message));
      return;
    }
    if (error) {
      next(error);
      return;
    }
    if (!req.file) {
      next(new AppError(400, "AVATAR_REQUIRED", "Avatar file is required"));
      return;
    }
    next();
  });
};
