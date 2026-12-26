import cloudinaryPackage from "cloudinary";
import { env } from "./env.js";
import { AppError } from "../utils/AppError.js";

const cloudinary = cloudinaryPackage.v2;

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export const isCloudinaryConfigured = () =>
  [env.CLOUDINARY_CLOUD_NAME, env.CLOUDINARY_API_KEY, env.CLOUDINARY_API_SECRET].every(
    (value) =>
      Boolean(value) &&
      typeof value === "string" &&
      !value.toLowerCase().startsWith("replace-with"),
  );

export const uploadAvatarBuffer = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "spotify/avatars",
        transformation: [{ width: 400, height: 400, crop: "fill" }],
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          reject(new AppError(400, "INVALID_IMAGE", "Invalid image file"));
          return;
        }
        resolve(result);
      },
    );
    stream.end(buffer);
  });

export const uploadArtistImageBuffer = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "spotify/artists",
        transformation: [{ width: 600, height: 600, crop: "fill" }],
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          reject(new AppError(400, "INVALID_IMAGE", "Invalid image file"));
          return;
        }
        resolve(result);
      },
    );
    stream.end(buffer);
  });

export const uploadAlbumCoverBuffer = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "spotify/albums",
        transformation: [{ width: 600, height: 600, crop: "fill" }],
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          reject(
            new AppError(
              400,
              "INVALID_IMAGE",
              "Invalid image file",
            ),
          );
          return;
        }
        resolve(result);
      },
    );
    stream.end(buffer);
  });

export const deleteCloudinaryAsset = (publicId) =>
  cloudinary.uploader.destroy(publicId, { resource_type: "image" });

export const deleteAudioAsset = (publicId) =>
  cloudinary.uploader.destroy(publicId, { resource_type: "video" });

export const uploadTrackAudioBuffer = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "spotify/tracks", resource_type: "video" },
      (error, result) => {
        if (error) reject(new AppError(400, "INVALID_AUDIO_FILE", "Invalid audio file"));
        else resolve(result);
      },
    );
    stream.end(buffer);
  });

export const uploadTrackCoverBuffer = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "spotify/tracks/covers",
        transformation: [{ width: 600, height: 600, crop: "fill" }],
        resource_type: "image",
      },
      (error, result) => {
        if (error) reject(new AppError(400, "INVALID_IMAGE", "Invalid image file"));
        else resolve(result);
      },
    );
    stream.end(buffer);
  });

export const uploadPlaylistCoverBuffer = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "spotify/playlists",
        transformation: [{ width: 600, height: 600, crop: "fill" }],
        resource_type: "image",
      },
      (error, result) => {
        if (error) reject(new AppError(400, "INVALID_IMAGE", "Invalid image file"));
        else resolve(result);
      },
    );
    stream.end(buffer);
  });

export { cloudinary };
