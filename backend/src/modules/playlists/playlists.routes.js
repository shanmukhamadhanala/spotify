import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { playlistsController } from "./playlists.controller.js";

const router = Router();

router.get("/", playlistsController.list);
router.get("/:playlistId", playlistsController.getById);
router.post("/", authenticate, playlistsController.create);
router.patch("/:playlistId", authenticate, playlistsController.update);
router.delete("/:playlistId", authenticate, playlistsController.remove);
router.post("/:playlistId/tracks", authenticate, playlistsController.addTrack);
router.delete(
  "/:playlistId/tracks/:trackId",
  authenticate,
  playlistsController.removeTrack,
);

export default router;
