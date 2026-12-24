import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";

export const optionalAuthenticate = async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !/^Bearer\s+\S+$/.test(authHeader)) {
    return next();
  }

  try {
    const payload = jwt.verify(
      authHeader.slice(authHeader.indexOf(" ") + 1),
      env.JWT_ACCESS_SECRET,
    );
    const user = await User.findById(payload.sub);
    if (user && user.isActive !== false) req.user = user;
  } catch {
    // Missing or invalid credentials are intentionally anonymous.
  }
  return next();
};
