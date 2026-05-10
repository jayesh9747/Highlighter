import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { Highlight } from "../models/Highlight.js";
import { getDomain, normalizeUrl } from "../services/normalizeUrl.js";
import { serializeHighlight } from "../services/serializers.js";

export const highlightsRouter = Router();
highlightsRouter.use(requireAuth);

const colorSchema = z.enum(["yellow", "green", "pink", "blue"]);

const createHighlightSchema = z.object({
  url: z.string().url(),
  domain: z.string().min(1).optional(),
  pageTitle: z.string().default(""),
  sourceApp: z.string().trim().min(1).optional(),
  conversationId: z.string().trim().min(1).optional(),
  conversationTitle: z.string().trim().optional(),
  messageRole: z.enum(["user", "assistant", "system", "unknown"]).optional(),
  messageIndex: z.number().int().min(0).optional(),
  selectedText: z.string().min(1),
  note: z.string().default(""),
  color: colorSchema.default("yellow"),
  startOffset: z.number().int().min(0),
  endOffset: z.number().int().min(0),
  prefixText: z.string().default(""),
  suffixText: z.string().default(""),
  domPath: z.string().default(""),
  occurrenceIndex: z.number().int().min(0).default(0)
});

const updateHighlightSchema = z.object({
  note: z.string().optional(),
  color: colorSchema.optional()
});

function userObjectId(reqUserId: string) {
  return new mongoose.Types.ObjectId(reqUserId);
}

highlightsRouter.post("/highlights", async (req, res, next) => {
  try {
    const input = createHighlightSchema.parse(req.body);
    const normalizedUrl = normalizeUrl(input.url);
    const highlight = await Highlight.create({
      ...input,
      normalizedUrl,
      domain: input.domain ?? getDomain(input.url),
      userId: userObjectId(req.user!.id)
    });
    res.status(201).json({ highlight: serializeHighlight(highlight) });
  } catch (error) {
    next(error);
  }
});

highlightsRouter.get("/highlights", async (req, res, next) => {
  try {
    const url = z.string().url().parse(req.query.url);
    const items = await Highlight.find({
      userId: userObjectId(req.user!.id),
      normalizedUrl: normalizeUrl(url)
    }).sort({ createdAt: -1 });
    res.json({ items: items.map(serializeHighlight) });
  } catch (error) {
    next(error);
  }
});

highlightsRouter.get("/highlights/page", async (req, res, next) => {
  try {
    const domain = z.string().min(1).parse(req.query.domain);
    const items = await Highlight.find({
      userId: userObjectId(req.user!.id),
      domain
    }).sort({ createdAt: -1 });
    res.json({ items: items.map(serializeHighlight) });
  } catch (error) {
    next(error);
  }
});

highlightsRouter.put("/highlights/:id", async (req, res, next) => {
  try {
    const input = updateHighlightSchema.parse(req.body);
    const highlight = await Highlight.findOneAndUpdate(
      { _id: req.params.id, userId: userObjectId(req.user!.id) },
      { $set: input },
      { new: true }
    );
    if (!highlight) {
      return res.status(404).json({ error: { message: "Highlight not found", code: "HIGHLIGHT_NOT_FOUND" } });
    }
    res.json({ highlight: serializeHighlight(highlight) });
  } catch (error) {
    next(error);
  }
});

highlightsRouter.delete("/highlights/:id", async (req, res, next) => {
  try {
    const deleted = await Highlight.findOneAndDelete({ _id: req.params.id, userId: userObjectId(req.user!.id) });
    if (!deleted) {
      return res.status(404).json({ error: { message: "Highlight not found", code: "HIGHLIGHT_NOT_FOUND" } });
    }
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

highlightsRouter.get("/search", async (req, res, next) => {
  try {
    const q = z.string().trim().min(1).parse(req.query.q);
    const domain = z.string().trim().optional().parse(req.query.domain);
    const color = colorSchema.optional().parse(req.query.color);
    const from = z.string().datetime().optional().parse(req.query.from);
    const to = z.string().datetime().optional().parse(req.query.to);

    const query: Record<string, unknown> = {
      userId: userObjectId(req.user!.id),
      $or: [
        { selectedText: { $regex: q, $options: "i" } },
        { note: { $regex: q, $options: "i" } },
        { pageTitle: { $regex: q, $options: "i" } },
        { conversationTitle: { $regex: q, $options: "i" } }
      ]
    };

    if (domain) query.domain = domain;
    if (color) query.color = color;
    if (from || to) {
      query.createdAt = {
        ...(from ? { $gte: new Date(from) } : {}),
        ...(to ? { $lte: new Date(to) } : {})
      };
    }

    const items = await Highlight.find(query).sort({ createdAt: -1 }).limit(100);
    res.json({ items: items.map(serializeHighlight) });
  } catch (error) {
    next(error);
  }
});
