const jwt = require("jsonwebtoken");
const User = require("../models/User");
const env = require("../config/env");

/**
 * Verify JWT Bearer token from Authorization header and attach req.user.
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Not authorized: missing token" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, env.jwtSecret);

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: "Not authorized: user no longer exists" });
    }

    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ message: "Not authorized: invalid or expired token" });
  }
};

/**
 * Role-based access control middleware.
 * Example: router.post("/jobs", protect, authorize("recruiter"), createJob)
 */
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      message: `Access denied: requires role (${allowedRoles.join(" or ")})`,
    });
  }
  return next();
};

module.exports = { protect, authorize };
