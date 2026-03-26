// ─── REQUIRE ROLE MIDDLEWARE ──────────────────────────────────────────────────
// @desc    Restricts a route to users matching one of the specified roles.
//          Must be used after the `protect` middleware so req.user is populated.
//          Roles are matched against both req.user.app_role (system access level)
//          and req.user.staff_role (professional identity) — pass either value.
// @usage   router.delete("/:id", protect, requireRole("admin"), handler)
// @usage   router.post("/", protect, requireRole("admin", "veterinarian"), handler)
export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) {
      res.status(403);
      return next(new Error("Forbidden: insufficient permissions"));
    }
    const { app_role, staff_role } = req.user;
    const hasRole = roles.some(
      (role) => role === app_role || role === staff_role,
    );
    if (!hasRole) {
      res.status(403);
      return next(new Error("Forbidden: insufficient permissions"));
    }
    next();
  };
