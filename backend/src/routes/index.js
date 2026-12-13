import { Router } from "express";
import adminRoutes from "../modules/admin/admin.routes.js";
import albumRoutes from "../modules/albums/albums.routes.js";
import artistRoutes from "../modules/artists/artists.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import libraryRoutes from "../modules/library/library.routes.js";
import playlistRoutes from "../modules/playlists/playlists.routes.js";
import trackRoutes from "../modules/tracks/tracks.routes.js";
import userRoutes from "../modules/users/users.routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/tracks", trackRoutes);
router.use("/albums", albumRoutes);
router.use("/artists", artistRoutes);
router.use("/playlists", playlistRoutes);
router.use("/library", libraryRoutes);
router.use("/admin", adminRoutes);

export default router;
