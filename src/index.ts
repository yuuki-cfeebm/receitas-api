import { app } from "./app.js";
import { env } from "./config/env.js";

const server = app.listen(env.PORT, () => {
  console.log(`🍳 receitas-api rodando em http://localhost:${env.PORT}`);
});

const shutdown = (signal: string) => {
  console.log(`${signal} recebido, encerrando...`);
  server.close(() => process.exit(0));
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
