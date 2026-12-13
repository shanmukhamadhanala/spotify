export const errorHandler = (error, _req, res, _next) => {
  const statusCode = error.statusCode ?? 500;

  res.status(statusCode).json({
    success: false,
    error: {
      code: error.code ?? "INTERNAL_SERVER_ERROR",
      message:
        statusCode === 500
          ? "An unexpected server error occurred"
          : error.message,
      details: error.details,
    },
  });
};
