export const authorize = (...allowedRoles) => {
  return (req, _res, next) => {
    const roles = Array.isArray(req.user?.roles)
      ? req.user.roles
      : req.user?.role
        ? [req.user.role]
        : [];
    const isAllowed = allowedRoles.some((role) => roles.includes(role));

    if (!isAllowed) {
      return next({
        statusCode: 403,
        code: "FORBIDDEN",
        message: "You do not have permission to perform this action",
      });
    }

    return next();
  };
};
