import type { ErrorRequestHandler, RequestHandler } from "express";
import multer from "multer";
import { z } from "zod";
import { AppError } from "../errors/AppError.js";
import { MAX_FILE_SIZE } from "./upload.js";

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: { code: "ROUTE_NOT_FOUND", message: `Rota ${req.method} ${req.path} não encontrada.` },
  });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }

  if (err instanceof z.ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Dados inválidos.",
        details: z.flattenError(err),
      },
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const isSize = err.code === "LIMIT_FILE_SIZE";
    res.status(isSize ? 413 : 400).json({
      error: {
        code: err.code,
        message: isSize
          ? `Arquivo muito grande. Limite de ${MAX_FILE_SIZE / 1024 / 1024} MB.`
          : err.code === "LIMIT_UNEXPECTED_FILE"
            ? 'Envie uma única imagem no campo "image".'
            : err.message,
      },
    });
    return;
  }

  // JSON malformado no corpo da requisição
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: { code: "INVALID_JSON", message: "JSON inválido no corpo da requisição." } });
    return;
  }

  console.error("[erro não tratado]", err);
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Erro interno do servidor." } });
};
