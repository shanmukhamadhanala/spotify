import { validationResult } from "express-validator";

export const validate = (req, _res, next) => {
  const errors = validationResult(req);

  if (errors.isEmpty()) {
    return next();
  }

  return next({
    statusCode: 422,
    code: "VALIDATION_ERROR",
    message: "Request validation failed",
    details: errors.array({ onlyFirstError: true }),
  });
};
