import { applicationDefault, cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { env } from "./env.js";

let db: Firestore | undefined;

function initApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = env;

  if (FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY) {
    return initializeApp({
      credential: cert({
        projectId: FIREBASE_PROJECT_ID,
        clientEmail: FIREBASE_CLIENT_EMAIL,
        // Chaves vindas de .env costumam ter "\n" literais.
        privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      }),
    });
  }

  // Usa GOOGLE_APPLICATION_CREDENTIALS ou as credenciais padrão do ambiente (ex.: Cloud Run).
  return initializeApp({
    credential: applicationDefault(),
    ...(FIREBASE_PROJECT_ID ? { projectId: FIREBASE_PROJECT_ID } : {}),
  });
}

/**
 * Firestore inicializado sob demanda: a API sobe (e a extração funciona)
 * mesmo se o Firebase ainda não estiver configurado.
 */
export function getDb(): Firestore {
  if (!db) {
    db = getFirestore(initApp());
    db.settings({ ignoreUndefinedProperties: true });
  }
  return db;
}
