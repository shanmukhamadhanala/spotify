import multer from "multer";
import { AppError } from "../utils/AppError.js";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export const uploadImage = (fieldName) => {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (_req, file, callback) => {
      if (!allowedTypes.has(file.mimetype)) {
        callback(
          new AppError(
            400,
            `INVALID_${fieldName.toUpperCase()}_TYPE`,
            `${fieldName === "avatar" ? "Avatar" : "Image"} must be a JPEG, PNG, or WebP image`,
          ),
        );
        return;
      }
      callback(null, true);
    },
  }).single(fieldName);

  return (req, res, next) => {
    upload(req, res, (error) => {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    if (error?.code === "LIMIT_FILE_SIZE") {
      next(new AppError(400, `${fieldName.toUpperCase()}_TOO_LARGE`, `${fieldName === "avatar" ? "Avatar" : "Image"} must be 2 MB or less`));
      return;
    }
    if (error instanceof multer.MulterError) {
      next(new AppError(400, `${fieldName.toUpperCase()}_UPLOAD_ERROR`, error.message));
      return;
    }
    if (error) {
      next(error);
      return;
    }
    if (!req.file) {
      next(new AppError(400, `${fieldName.toUpperCase()}_REQUIRED`, `${fieldName === "avatar" ? "Avatar" : "Image"} file is required`));
      return;
    }
    next();
    });
  };
};

export const uploadAvatar = uploadImage("avatar");

const allowedAudioTypes = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
  "audio/ogg",
  "audio/flac",
]);

export const uploadAudio = (fieldName) => {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: (_req, file, callback) => {
      if (!allowedAudioTypes.has(file.mimetype)) {
        callback(new AppError(400, "INVALID_AUDIO_TYPE", "Invalid audio file"));
        return;
      }
      callback(null, true);
    },
  }).single(fieldName);

  return (req, res, next) => {
    upload(req, res, (error) => {
      if (error instanceof AppError) {
        next(error);
        return;
      }
      if (error?.code === "LIMIT_FILE_SIZE") {
        next(new AppError(400, "AUDIO_TOO_LARGE", "Audio must be 15 MB or less"));
        return;
      }
      if (error instanceof multer.MulterError) {
        next(new AppError(400, "AUDIO_UPLOAD_ERROR", error.message));
        return;
      }
      if (error) {
        next(error);
        return;
      }
      if (!req.file) {
        next(new AppError(400, "AUDIO_REQUIRED", "Audio file is required"));
        return;
      }
      next();
    });
  };
};
