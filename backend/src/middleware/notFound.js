export const notFound = (req, _res, next) => {
  next({
    statusCode: 404,
    code: "ROUTE_NOT_FOUND",
    message: `No route matches ${req.method} ${req.originalUrl}`,
  });
};
