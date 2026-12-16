# receitas-api

API REST do app de receitas. Extrai receitas de fotos e prints com o Google Gemini (`gemini-3.5-flash-lite`) e salva no Firebase Firestore (coleção `recipes`).

Stack: Node.js, Express 5, TypeScript, Zod 4, Multer, `@google/genai` e `firebase-admin`.

## Como rodar

```bash
npm install
cp .env.example .env   # preencha GEMINI_API_KEY e as credenciais do Firebase
npm run dev            # http://localhost:3333
```

| Script | O que faz |
|---|---|
| `npm run dev` | Sobe em modo watch com `tsx` (lê o `.env`) |
| `npm run build` | Compila para `dist/` |
| `npm start` | Roda o build |
| `npm run typecheck` | Checa os tipos sem gerar arquivos |

Requer Node 20.12 ou superior, por causa do `--env-file-if-exists`.

### Firebase
Gere uma service account no console do Firebase (Configurações do projeto → Contas de serviço). Depois, escolha uma das opções:
- preencher `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` e `FIREBASE_PRIVATE_KEY` no `.env`; **ou**
- salvar o JSON como `serviceAccount.json`, que já está no `.gitignore`, e definir `GOOGLE_APPLICATION_CREDENTIALS=./serviceAccount.json`.

O Firestore só é inicializado na primeira rota que o usa. Assim, `/extract` funciona mesmo sem Firebase configurado.

## Endpoints

Base: `/api/recipes`. Respostas de sucesso vêm em `{ "data": ... }`, e erros em `{ "error": { "code", "message", "details?" } }`.

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/health` | Healthcheck |
| `POST` | `/api/recipes/extract` | Extrai a receita de uma imagem **sem salvar** |
| `GET` | `/api/recipes?limit=50` | Lista as receitas, das mais recentes para as mais antigas (máximo de 100) |
| `GET` | `/api/recipes/:id` | Busca uma receita |
| `POST` | `/api/recipes` | Cria uma receita (201) |
| `PUT` | `/api/recipes/:id` | Substitui uma receita |
| `DELETE` | `/api/recipes/:id` | Remove uma receita (204) |

Fluxo previsto para o front-end: `POST /extract` → o usuário revisa ou edita → `POST /api/recipes`.

### Extração

```bash
curl -F "image=@print.jpg" http://localhost:3333/api/recipes/extract
```

- Envie `multipart/form-data` com o campo **`image`**.
- Formatos aceitos: JPEG, PNG ou WEBP, com até 10 MB.

| Status | Código | Quando |
|---|---|---|
| 400 | `IMAGE_REQUIRED` | Nenhuma imagem no campo `image` |
| 413 | `LIMIT_FILE_SIZE` | Arquivo acima de 10 MB |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Formato fora de JPEG, PNG ou WEBP |
| 422 | `NOT_A_RECIPE` | A imagem não contém uma receita |
| 422 | `RECIPE_NOT_EXTRACTED` | A saída da IA não passou na validação |
| 502 | `AI_*` | Falha no Gemini |

### Corpo da receita (POST/PUT, e retorno de `/extract`)

```json
{
  "titulo": "Bolo de cenoura",
  "descricao": "Bolo fofinho com cobertura de chocolate.",
  "tempoPreparoMinutos": 50,
  "porcoes": 8,
  "ingredientes": [{ "nome": "cenoura", "quantidade": "3", "unidade": "unidades" }],
  "passos": [{ "ordem": 1, "instrucao": "Bata as cenouras com os ovos.", "dica": "Use cenouras médias." }]
}
```

No POST/PUT, o campo opcional `foto` aceita uma data URL JPEG, PNG ou WEBP com até 300.000 caracteres. O `/extract` não devolve `foto`.

As receitas salvas também trazem `id`, `criadoEm` e `atualizadoEm` (datas em ISO 8601). Um corpo inválido retorna `400 VALIDATION_ERROR`, com `details.fieldErrors`.

## Estrutura

```
src/
  index.ts                  # bootstrap do servidor
  app.ts                    # express, cors, rotas, handlers de erro
  config/env.ts             # validação das variáveis de ambiente (zod)
  config/firebase.ts        # firebase-admin (inicialização sob demanda)
  schemas/recipe.schema.ts  # contrato da receita (zod)
  services/gemini.service.ts      # extração via Gemini + validação
  services/recipes.repository.ts  # CRUD no Firestore
  middlewares/upload.ts     # multer (memória, 10 MB, jpeg/png/webp)
  middlewares/errorHandler.ts
  routes/recipes.routes.ts
```
