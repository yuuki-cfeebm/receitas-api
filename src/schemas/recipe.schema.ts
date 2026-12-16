import { z } from "zod";

export const IngredienteSchema = z.object({
  nome: z.string().trim().min(1),
  quantidade: z.string().trim(),
  unidade: z.string().trim(),
});

export const PassoSchema = z.object({
  ordem: z.number().int().positive(),
  instrucao: z.string().trim().min(1),
  dica: z.string().optional(),
});

export const ReceitaExtractedSchema = z.object({
  titulo: z.string().trim().min(1),
  descricao: z.string().optional(),
  tempoPreparoMinutos: z.number().int().positive().optional(),
  porcoes: z.number().int().positive().optional(),
  ingredientes: z.array(IngredienteSchema).min(1),
  passos: z.array(PassoSchema).min(1),
});

/** Limite da foto em caracteres; o documento do Firestore aceita no máximo 1 MiB no total. */
const MAX_FOTO_LENGTH = 300_000;

/** Corpo aceito em POST/PUT /api/recipes: o contrato da extração mais a foto do prato (data URL). */
export const ReceitaInputSchema = ReceitaExtractedSchema.extend({
  foto: z
    .string()
    .max(MAX_FOTO_LENGTH, "Foto muito grande.")
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, "Foto inválida. Envie uma data URL JPEG, PNG ou WEBP.")
    .optional(),
});

export const RecipeIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(1500),
});

export type Ingrediente = z.infer<typeof IngredienteSchema>;
export type Passo = z.infer<typeof PassoSchema>;
export type ReceitaExtracted = z.infer<typeof ReceitaExtractedSchema>;
export type ReceitaInput = z.infer<typeof ReceitaInputSchema>;

/** Receita como devolvida pela API. */
export type Receita = ReceitaInput & {
  id: string;
  criadoEm: string;
  atualizadoEm: string;
};
