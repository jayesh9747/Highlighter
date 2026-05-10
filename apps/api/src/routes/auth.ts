import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { User } from "../models/User.js";
import { serializeUser } from "../services/serializers.js";
import { signToken } from "../services/tokens.js";

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email().transform((value) => value.toLowerCase()),
  password: z.string().min(8),
  name: z.string().trim().min(1).optional()
});

const loginSchema = z.object({
  email: z.string().email().transform((value) => value.toLowerCase()),
  password: z.string().min(1)
});

authRouter.post("/auth/register", async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: input.email });
    if (existing) {
      return res.status(409).json({ error: { message: "Email is already registered", code: "EMAIL_EXISTS" } });
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await User.create({ email: input.email, name: input.name, passwordHash });
    const token = signToken({ sub: user._id.toString(), email: user.email });
    res.status(201).json({ token, user: serializeUser(user) });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/auth/login", async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const user = await User.findOne({ email: input.email });
    const passwordMatches = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
    if (!user || !passwordMatches) {
      return res.status(401).json({ error: { message: "Invalid email or password", code: "BAD_CREDENTIALS" } });
    }

    const token = signToken({ sub: user._id.toString(), email: user.email });
    res.json({ token, user: serializeUser(user) });
  } catch (error) {
    next(error);
  }
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user?.id);
  if (!user) {
    return res.status(404).json({ error: { message: "User not found", code: "USER_NOT_FOUND" } });
  }
  res.json({ user: serializeUser(user) });
});
