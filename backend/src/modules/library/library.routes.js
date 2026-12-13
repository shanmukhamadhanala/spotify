import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { libraryController } from "./library.controller.js";

const router = Router();

router.get("/", authenticate, libraryController.getLibrary);
router.post("/tracks/:trackId", authenticate, libraryController.saveTrack);
router.delete("/tracks/:trackId", authenticate, libraryController.removeTrack);
router.post("/albums/:albumId", authenticate, libraryController.saveAlbum);
router.delete("/albums/:albumId", authenticate, libraryController.removeAlbum);

export default router;
