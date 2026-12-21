import { Router } from "express";
import rateLimit from "express-rate-limit";
import { body } from "express-validator";
import { authenticate } from "../../middleware/authenticate.js";
import { validate } from "../../middleware/validate.js";
import { authController } from "./auth.controller.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({
      success: false,
      error: {
        code: "TOO_MANY_REQUESTS",
        message: "Too many requests",
      },
    }),
});

const passwordRule = body("password")
  .isString()
  .withMessage("Password must be a string")
  .isLength({ min: 8 })
  .withMessage("Password must be at least 8 characters")
  .matches(/[A-Za-z]/)
  .withMessage("Password must contain at least one letter")
  .matches(/[0-9]/)
  .withMessage("Password must contain at least one number");

const registerRules = [
  body("name")
    .isString()
    .withMessage("Name must be a string")
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage("Name must be between 2 and 50 characters"),
  body("email").isEmail().withMessage("Email is invalid").normalizeEmail(),
  passwordRule,
];

const loginRules = [
  body("email").isEmail().withMessage("Email is invalid").normalizeEmail(),
  body("password").isString().withMessage("Password must be a string"),
];

const refreshRules = [
  body("refreshToken")
    .isString()
    .withMessage("refreshToken must be a string")
    .notEmpty()
    .withMessage("refreshToken is required"),
];

router.post("/register", authLimiter, registerRules, validate, authController.register);
router.post("/login", authLimiter, loginRules, validate, authController.login);
router.post("/refresh", refreshRules, validate, authController.refresh);
router.post("/logout", authenticate, authController.logout);
router.get("/me", authenticate, authController.getMe);

export default router;
