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

/** Corpo aceito em POST/PUT /api/recipes (mesmo contrato da extração). */
export const ReceitaInputSchema = ReceitaExtractedSchema;

export const RecipeIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(1500),
});

export type Ingrediente = z.infer<typeof IngredienteSchema>;
export type Passo = z.infer<typeof PassoSchema>;
export type ReceitaExtracted = z.infer<typeof ReceitaExtractedSchema>;
export type ReceitaInput = z.infer<typeof ReceitaInputSchema>;

/** Receita como devolvida pela API. */
export type Receita = ReceitaExtracted & {
  id: string;
  criadoEm: string;
  atualizadoEm: string;
};
