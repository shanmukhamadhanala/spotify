import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";

export const signAccessToken = (user) =>
  jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES },
  );

export const signRefreshToken = (user) =>
  jwt.sign(
    { sub: user._id.toString() },
    env.JWT_REFRESH_SECRET,
    {
      expiresIn: env.JWT_REFRESH_EXPIRES,
      jwtid: crypto.randomUUID(),
    },
  );

export const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");
