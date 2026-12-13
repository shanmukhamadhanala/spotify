import { Router } from "express";
import { albumsController } from "./albums.controller.js";

const router = Router();

router.get("/", albumsController.list);
router.get("/:albumId", albumsController.getById);
router.get("/:albumId/tracks", albumsController.getTracks);

export default router;
