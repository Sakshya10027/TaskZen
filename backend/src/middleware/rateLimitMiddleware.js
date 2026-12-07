const attempts = new Map();

export const createJoinRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  maxAttempts = 12,
} = {}) => {
  return (req, res, next) => {
    if (process.env.NODE_ENV === "test" && req.headers["x-enable-rate-limit"] !== "true") {
      return next();
    }

    const key = req.user?._id?.toString() || req.ip || "anonymous";
    const now = Date.now();
    const record = attempts.get(key) || [];
    const recent = record.filter((ts) => now - ts < windowMs);

    if (recent.length >= maxAttempts) {
      return res.status(429).json({
        message: "Too many join attempts. Please wait before trying again.",
      });
    }

    recent.push(now);
    attempts.set(key, recent);
    next();
  };
};

export const resetJoinRateLimiter = () => {
  attempts.clear();
};
