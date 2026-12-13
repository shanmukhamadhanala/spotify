import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const authenticate = (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return next({
      statusCode: 401,
      code: "AUTH_TOKEN_MISSING",
      message: "Authentication token is required",
    });
  }

  const token = authHeader.slice(7);

  try {
    req.user = jwt.verify(token, env.JWT_ACCESS_SECRET);
    return next();
  } catch {
    return next({
      statusCode: 401,
      code: "AUTH_TOKEN_INVALID",
      message: "Authentication token is invalid or expired",
    });
  }
};
