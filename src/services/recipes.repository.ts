import { FieldValue, Timestamp, type DocumentSnapshot } from "firebase-admin/firestore";
import { getDb } from "../config/firebase.js";
import { AppError } from "../errors/AppError.js";
import type { Receita, ReceitaInput } from "../schemas/recipe.schema.js";

const COLLECTION = "recipes";

const collection = () => getDb().collection(COLLECTION);

function toIso(value: unknown): string {
  return value instanceof Timestamp ? value.toDate().toISOString() : new Date(0).toISOString();
}

function toReceita(doc: DocumentSnapshot): Receita {
  const data = doc.data();
  if (!data) throw new AppError(404, "Receita não encontrada.", "RECIPE_NOT_FOUND");

  const { criadoEm, atualizadoEm, ...rest } = data;
  return {
    ...(rest as ReceitaInput),
    id: doc.id,
    criadoEm: toIso(criadoEm),
    atualizadoEm: toIso(atualizadoEm),
  };
}

export async function createRecipe(input: ReceitaInput): Promise<Receita> {
  const ref = await collection().add({
    ...input,
    criadoEm: FieldValue.serverTimestamp(),
    atualizadoEm: FieldValue.serverTimestamp(),
  });
  return toReceita(await ref.get());
}

export async function listRecipes(limit = 50): Promise<Receita[]> {
  const snap = await collection().orderBy("criadoEm", "desc").limit(limit).get();
  return snap.docs.map(toReceita);
}

export async function getRecipe(id: string): Promise<Receita> {
  return toReceita(await collection().doc(id).get());
}

export async function updateRecipe(id: string, input: ReceitaInput): Promise<Receita> {
  const ref = collection().doc(id);

  // Substitui o conteúdo da receita, preservando a data de criação.
  await getDb().runTransaction(async (tx) => {
    const current = await tx.get(ref);
    if (!current.exists) throw new AppError(404, "Receita não encontrada.", "RECIPE_NOT_FOUND");
    tx.set(ref, {
      ...input,
      criadoEm: current.get("criadoEm"),
      atualizadoEm: FieldValue.serverTimestamp(),
    });
  });

  return toReceita(await ref.get());
}

export async function deleteRecipe(id: string): Promise<void> {
  const ref = collection().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new AppError(404, "Receita não encontrada.", "RECIPE_NOT_FOUND");
  await ref.delete();
}
