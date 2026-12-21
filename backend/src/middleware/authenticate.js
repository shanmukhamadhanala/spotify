import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

export const authenticate = async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !/^Bearer\s+\S+$/.test(authHeader)) {
    return next(
      new AppError(401, "AUTH_TOKEN_MISSING", "Authentication token is required"),
    );
  }

  const token = authHeader.slice(authHeader.indexOf(" ") + 1);

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
  } catch {
    return next(
      new AppError(401, "AUTH_TOKEN_INVALID", "Authentication token is invalid or expired"),
    );
  }

  try {
    const user = await User.findById(payload.sub);

    if (!user || user.isActive === false) {
      return next(
        new AppError(401, "AUTH_TOKEN_INVALID", "Authentication token is invalid or expired"),
      );
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};
