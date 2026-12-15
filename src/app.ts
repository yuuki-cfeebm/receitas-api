import cors from "cors";
import express from "express";
import { corsOrigins } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import { recipesRouter } from "./routes/recipes.routes.js";

export const app = express();

app.disable("x-powered-by");
app.use(cors({ origin: corsOrigins }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/recipes", recipesRouter);

app.use(notFoundHandler);
app.use(errorHandler);
