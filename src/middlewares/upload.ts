import multer from "multer";
import { AppError } from "../errors/AppError.js";

export const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (_req, file, cb) => {
    if ((ALLOWED_MIME_TYPES as readonly string[]).includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new AppError(
          415,
          `Tipo de arquivo não suportado (${file.mimetype}). Envie JPEG, PNG ou WEBP.`,
          "UNSUPPORTED_MEDIA_TYPE",
        ),
      );
    }
  },
});
