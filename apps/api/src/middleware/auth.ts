import type { NextFunction, Request, Response } from "express";
import { User } from "../models/User.js";
import { verifyToken } from "../services/tokens.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
      };
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const header = req.header("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : undefined;
    if (!token) {
      return res.status(401).json({ error: { message: "Missing bearer token", code: "AUTH_REQUIRED" } });
    }

    const payload = verifyToken(token);
    const user = await User.findById(payload.sub).select("_id email").lean();
    if (!user) {
      return res.status(401).json({ error: { message: "Invalid session", code: "AUTH_INVALID" } });
    }

    req.user = { id: user._id.toString(), email: user.email };
    next();
  } catch {
    res.status(401).json({ error: { message: "Invalid or expired token", code: "AUTH_INVALID" } });
  }
}
