import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export function notFound(req: Request, res: Response) {
  res.status(404).json({ error: { message: `Route not found: ${req.method} ${req.path}`, code: "NOT_FOUND" } });
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      error: {
        message: error.issues.map((issue) => issue.message).join(", "),
        code: "VALIDATION_ERROR"
      }
    });
  }

  const message = error instanceof Error ? error.message : "Unexpected server error";
  res.status(500).json({ error: { message, code: "SERVER_ERROR" } });
}
