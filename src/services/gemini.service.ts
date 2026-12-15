import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../errors/AppError.js";
import { ReceitaExtractedSchema, type ReceitaExtracted } from "../schemas/recipe.schema.js";

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

/**
 * Resposta da IA: um envelope que permite ao modelo dizer "não é receita"
 * em vez de inventar uma.
 */
const AiResponseSchema = z.object({
  ehReceita: z.boolean(),
  motivo: z.string().optional(),
  receita: ReceitaExtractedSchema.optional(),
});

const ALLOWED_SCHEMA_KEYS = new Set([
  "type", "properties", "required", "items", "enum",
  "minimum", "maximum", "minItems", "maxItems", "description",
]);

/**
 * Converte o schema Zod em JSON Schema e mantém só as palavras-chave que o
 * Gemini aceita com segurança. A validação completa continua sendo do Zod.
 */
function toGeminiJsonSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(toGeminiJsonSchema);
  if (!node || typeof node !== "object") return node;

  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(src)) {
    if (key === "properties" && value && typeof value === "object") {
      out.properties = Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, toGeminiJsonSchema(v)]),
      );
    } else if (key === "exclusiveMinimum" && typeof value === "number") {
      // .positive() vira exclusiveMinimum: 0 → para inteiros, minimum: 1
      out.minimum = src.type === "integer" ? value + 1 : value;
    } else if (ALLOWED_SCHEMA_KEYS.has(key)) {
      out[key] = toGeminiJsonSchema(value);
    }
  }
  return out;
}

const responseJsonSchema = toGeminiJsonSchema(z.toJSONSchema(AiResponseSchema));

const PROMPT = `Você é um assistente que extrai receitas culinárias de imagens (fotos de livros, cadernos, prints de redes sociais, sites etc.).

Analise a imagem e responda SOMENTE com JSON no schema fornecido.

Regras:
- Se a imagem não contiver uma receita legível, responda {"ehReceita": false, "motivo": "<explicação curta>"} sem o campo "receita".
- Escreva tudo em português do Brasil, mesmo que a imagem esteja em outro idioma (traduza).
- "titulo": nome da receita. Se não houver, crie um título curto e descritivo.
- "descricao": resumo de 1 a 2 frases, apenas se houver informação para isso.
- "tempoPreparoMinutos": tempo total em minutos (converta horas). Omita se não estiver indicado.
- "porcoes": número de porções/rendimento em pessoas. Omita se não estiver indicado.
- "ingredientes": um item por ingrediente.
  - "quantidade": apenas o número/fração como texto (ex.: "2", "1/2", "1 e 1/2"). Use "" quando não houver (ex.: "sal a gosto").
  - "unidade": unidade por extenso no singular ou plural conforme a quantidade (ex.: "xícara", "colheres de sopa", "g", "ml", "unidade"). Use "a gosto" quando aplicável, ou "" se não houver.
  - "nome": apenas o ingrediente (ex.: "farinha de trigo").
- "passos": modo de preparo em ordem, "ordem" começando em 1, uma ação principal por passo.
  - "dica": só quando a imagem trouxer uma observação/dica ligada àquele passo.
- Não invente ingredientes, quantidades ou passos que não estejam na imagem.`;

/** Remove `null`s recursivamente (o modelo às vezes manda null em campos opcionais). */
function stripNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripNulls);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== null)
        .map(([k, v]) => [k, stripNulls(v)]),
    );
  }
  return value;
}

export async function extractRecipeFromImage(
  image: Buffer,
  mimeType: string,
): Promise<ReceitaExtracted> {
  let text: string | undefined;

  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType, data: image.toString("base64") } },
            { text: PROMPT },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema,
        temperature: 0.2,
      },
    });
    text = response.text;
  } catch (err) {
    console.error("[gemini] Falha na chamada:", err);
    throw new AppError(502, "Falha ao processar a imagem com a IA. Tente novamente.", "AI_UNAVAILABLE");
  }

  if (!text) {
    throw new AppError(502, "A IA não retornou conteúdo.", "AI_EMPTY_RESPONSE");
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new AppError(502, "A IA retornou um JSON inválido.", "AI_INVALID_JSON");
  }

  const parsed = AiResponseSchema.safeParse(stripNulls(raw));

  if (!parsed.success) {
    throw new AppError(
      422,
      "Não foi possível extrair uma receita completa desta imagem.",
      "RECIPE_NOT_EXTRACTED",
      z.flattenError(parsed.error),
    );
  }

  const { ehReceita, motivo, receita } = parsed.data;

  if (!ehReceita || !receita) {
    throw new AppError(
      422,
      motivo || "A imagem enviada não parece conter uma receita.",
      "NOT_A_RECIPE",
    );
  }

  // Garante a ordem sequencial dos passos (1..n).
  receita.passos = [...receita.passos]
    .sort((a, b) => a.ordem - b.ordem)
    .map((passo, i) => ({ ...passo, ordem: i + 1 }));

  return receita;
}
