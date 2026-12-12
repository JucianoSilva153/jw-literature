# jw-literature

Gestão de stock de publicações (entradas, saídas, cedências, contagem física, relatório mensal), com API .NET 10 + Angular 21 e base de dados **PostgreSQL**.

## Estrutura

```
src/JwLiterature.Api/JwLiterature.Api   API .NET 10 (EF Core + Npgsql)
src/JwLiterature.Ui                     Frontend Angular 21
Tests/JwLiterature.Api.Tests            Testes (xUnit, SQLite in-memory)
Dockerfile                              Imagem (Angular + API numa só origem)
docker-compose.yml                      Postgres + API para desenvolvimento local
scripts/migrate-sqlite-to-postgres.py   Migração de dados SQLite -> Postgres
deploy/                                 Modelos de configuração para a VPS
.github/workflows/ci-cd.yml             CI/CD (chama o ci-workflows: testes, imagem e deploy na VPS)
```

## Documentação de evolução

O plano por fases (âmbito, modelo de dados, API, UI, testes e critérios de aceitação) está em [`docs/fases/`](docs/fases/README.md).

## Desenvolvimento local

1. Subir o Postgres:

   ```bash
   docker compose -f src/JwLiterature.Api/JwLiterature.Api/docker-compose.yml up -d db
   ```

2. API (aplica as migrations automaticamente no arranque):

   ```bash
   dotnet run --project src/JwLiterature.Api/JwLiterature.Api
   ```

3. Frontend:

   ```bash
   cd src/JwLiterature.Ui
   npm ci
   npm start            # http://localhost:4200 (proxy /api -> localhost:8080)
   ```

4. Testes:

   ```bash
   dotnet test Tests/JwLiterature.Api.Tests
   ```

> Alternativa: subir tudo em Docker com `docker compose -f src/JwLiterature.Api/JwLiterature.Api/docker-compose.yml up --build` (API em http://localhost:8080).

## Deploy (VPS)

Cada push na `main` corre os testes, publica a imagem no GHCR e atualiza a VPS, através do
[ci-workflows](https://github.com/JucianoSilva153/ci-workflows). Se a versão nova não ficar saudável, a VPS volta à anterior.

1. No GitHub, criar o secret `DEPLOY_SSH_KEY`.
2. Na VPS, criar `/opt/apps/jw-literature/` a partir dos modelos em `deploy/` e preencher o `.env`.
3. Acrescentar ao Caddy o bloco de `deploy/Caddyfile.example`.

Variáveis principais:

| Variável | Para que serve |
|---|---|
| `ConnectionStrings__DefaultConnection` | Ligação ao PostgreSQL |
| `Auth__Username` / `Auth__Password` | Administrador criado numa base vazia. Fora de desenvolvimento, a API não inicia sem senha |

> Uma volta automática à versão anterior não desfaz migrações da base de dados.

Em desenvolvimento, o utilizador inicial é `admin` com a senha definida em `appsettings.Development.json`.

Os backups JSON só são aceites pela versão do formato que os criou. Para dados antigos, usar uma cópia da base (`pg_dump`).
