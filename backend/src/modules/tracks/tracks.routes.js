import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { tracksController } from "./tracks.controller.js";

const router = Router();

router.get("/", tracksController.list);
router.get("/:trackId", tracksController.getById);
router.post("/", authenticate, authorize("ARTIST", "ADMIN"), tracksController.create);
router.patch("/:trackId", authenticate, tracksController.update);
router.delete("/:trackId", authenticate, tracksController.remove);

export default router;
