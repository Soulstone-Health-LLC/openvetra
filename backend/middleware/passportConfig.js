import { Strategy as JwtStrategy, ExtractJwt } from "passport-jwt";
import User from "../models/userModel.js";
import Person from "../models/personModel.js";

// ─── PASSPORT JWT CONFIGURATION ───────────────────────────────────────────────
// Configures the JWT strategy used by the `protect` middleware.
//
// Token extraction order:
//   1. httpOnly cookie named "jwt" — used by the browser-based admin interface
//   2. Authorization: Bearer header — used by direct API consumers
//
// password_hash is stripped from the populated user so it never appears on req.user.

const cookieExtractor = (req) => req?.cookies?.jwt ?? null;

const opts = {
  jwtFromRequest: ExtractJwt.fromExtractors([
    cookieExtractor,
    ExtractJwt.fromAuthHeaderAsBearerToken(),
  ]),
  secretOrKey: process.env.JWT_SECRET,
};

export default (passport) => {
  passport.use(
    new JwtStrategy(opts, async (jwt_payload, done) => {
      try {
        const user = await User.findById(jwt_payload.id).select(
          "-password_hash",
        );
        if (!user) return done(null, false);

        // Reject deactivated users immediately — fixes bypass bug where a
        // deactivated user with a valid unexpired JWT could still hit all
        // protected routes.
        if (user.is_active === false) return done(null, false);

        // Attach staff_role from the linked Person (fetched fresh per request
        // so it's always current — staff_role changes take effect immediately).
        const person = await Person.findOne({ user_id: user._id })
          .select("staff_role")
          .lean();
        const userObj = user.toObject();
        userObj.staff_role = person?.staff_role ?? null;

        return done(null, userObj);
      } catch (error) {
        return done(error, false);
      }
    }),
  );
};
