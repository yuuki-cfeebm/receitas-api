import { Router } from "express";
import { z } from "zod";
import { AppError } from "../errors/AppError.js";
import { upload } from "../middlewares/upload.js";
import { ReceitaInputSchema, RecipeIdParamsSchema } from "../schemas/recipe.schema.js";
import { extractRecipeFromImage } from "../services/gemini.service.js";
import * as repo from "../services/recipes.repository.js";

export const recipesRouter = Router();

const ListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/**
 * POST /api/recipes/extract  (multipart/form-data, campo "image")
 * Extrai a receita da imagem SEM salvar — o front revisa e depois chama POST /api/recipes.
 */
recipesRouter.post("/extract", upload.single("image"), async (req, res) => {
  if (!req.file) {
    throw new AppError(400, 'Nenhuma imagem enviada. Use o campo "image" (multipart/form-data).', "IMAGE_REQUIRED");
  }
  const receita = await extractRecipeFromImage(req.file.buffer, req.file.mimetype);
  res.json({ data: receita });
});

recipesRouter.get("/", async (req, res) => {
  const { limit } = ListQuerySchema.parse(req.query);
  res.json({ data: await repo.listRecipes(limit) });
});

recipesRouter.get("/:id", async (req, res) => {
  const { id } = RecipeIdParamsSchema.parse(req.params);
  res.json({ data: await repo.getRecipe(id) });
});

recipesRouter.post("/", async (req, res) => {
  const input = ReceitaInputSchema.parse(req.body);
  const receita = await repo.createRecipe(input);
  res.status(201).location(`/api/recipes/${receita.id}`).json({ data: receita });
});

recipesRouter.put("/:id", async (req, res) => {
  const { id } = RecipeIdParamsSchema.parse(req.params);
  const input = ReceitaInputSchema.parse(req.body);
  res.json({ data: await repo.updateRecipe(id, input) });
});

recipesRouter.delete("/:id", async (req, res) => {
  const { id } = RecipeIdParamsSchema.parse(req.params);
  await repo.deleteRecipe(id);
  res.status(204).end();
});
