import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { adminController } from "./admin.controller.js";

const router = Router();

router.use(authenticate, authorize("ADMIN"));
router.get("/users", adminController.listUsers);
router.patch("/users/:userId/roles", adminController.updateRoles);

export default router;
