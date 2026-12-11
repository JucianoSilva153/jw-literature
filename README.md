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
.github/workflows/ci-cd.yml             CI (testes/build) + CD (Render deploy hook)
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

## Deploy (Render free + Neon free)

### 1. Base de dados (Neon)

1. Criar um projeto em https://neon.com (plano Free, permanente).
2. Copiar a **connection string direta** (não a pooled) — algo como
   `postgresql://user:pass@host/db?sslmode=require`.

### 2. Render (Web Service, Docker)

1. New > Web Service > ligar o repositório GitHub, branch `main`.
2. Runtime: **Docker** (usa o `Dockerfile` na raiz).
3. **Auto-Deploy: No** (o deploy é disparado pelo GitHub Actions via Deploy Hook).
4. Environment variables:
   - `ConnectionStrings__DefaultConnection` = connection string do Neon
   - `Auth__Username` = `admin`
   - `Auth__PasswordHash` = hash PBKDF2 do admin (rodar o valor antigo)
   - `ASPNETCORE_ENVIRONMENT` = `Production`
   - `Backup__IncludePhysicalSnapshot` = `false`
   - `Backup__AutoBackupEnabled` = `false`
5. Copiar o **Deploy Hook** (Settings > Deploy Hook).

### 3. GitHub

- Settings > Secrets and variables > Actions > New secret:
  `RENDER_DEPLOY_HOOK_URL` = URL do Deploy Hook do Render.

O workflow `.github/workflows/ci-cd.yml` corre os testes/build em PR e push e, em `main`, dispara o deploy no Render.

### 4. Migrar os dados existentes (SQLite -> Neon)

1. Aplicar o schema no Neon (correr a API localmente apontando para o Neon, ou
   `dotnet ef database update` com a connection string do Neon).
2. Correr o script (a partir da raiz), montando o ficheiro SQLite:

   ```bash
   docker run --rm \
     -e DATABASE_URL="postgresql://user:pass@host/db?sslmode=require" \
     -e SQLITE_PATH=/source/jwliterature.db \
     -v "Caminho/para/jwliterature.db:/source/jwliterature.db:ro" \
     -v "$PWD/scripts:/scripts:ro" \
     python:3-alpine \
     sh -c "pip install --quiet psycopg2-binary && python /scripts/migrate-sqlite-to-postgres.py"
   ```

O script insere na ordem das FKs, converte tipos e compara as contagens por tabela no fim.

## Notas (plano free)

- O Web Service do Render **adormece** após inatividade (~30-60 s no primeiro acesso).
- O Neon free: 0,5 GB, suspende o compute após 5 min de inatividade (retoma automaticamente).
- O *snapshot físico* de backup (SQLite) não é usado em Postgres; os backups JSON continuam a funcionar.
