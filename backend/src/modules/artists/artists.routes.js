import { Router } from "express";
import { artistsController } from "./artists.controller.js";

const router = Router();

router.get("/:artistId", artistsController.getById);
router.get("/:artistId/tracks", artistsController.getTracks);
router.get("/:artistId/albums", artistsController.getAlbums);

export default router;
