# syntax=docker/dockerfile:1

# O workflow de CI/CD so conhece dois alvos deste ficheiro:
#   - "test": corre os testes e falha se algo estiver mal
#   - o ultimo estagio: imagem final, a escutar na 8080 e com /health

# ── Site (Angular) ─────────────────────────────────────────────────────
FROM node:24-alpine AS ui
WORKDIR /ui
COPY src/JwLiterature.Ui/package.json src/JwLiterature.Ui/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY src/JwLiterature.Ui/ ./
RUN npm run build

# ── API (.NET) ─────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /repo
COPY src/JwLiterature.Api/JwLiterature.Api/JwLiterature.Api.csproj src/JwLiterature.Api/JwLiterature.Api/
COPY Tests/JwLiterature.Api.Tests/JwLiterature.Api.Tests.csproj Tests/JwLiterature.Api.Tests/
RUN dotnet restore Tests/JwLiterature.Api.Tests/JwLiterature.Api.Tests.csproj
COPY src/JwLiterature.Api/ src/JwLiterature.Api/

FROM api AS publish
RUN dotnet publish src/JwLiterature.Api/JwLiterature.Api/JwLiterature.Api.csproj -c Release -o /publish --no-restore

# ── Alvo "test" ────────────────────────────────────────────────────────
# O site ainda nao tem testes: aqui garante-se apenas que compila.
FROM api AS test
COPY Tests/ Tests/
RUN dotnet test Tests/JwLiterature.Api.Tests/JwLiterature.Api.Tests.csproj -c Release --no-restore
COPY --from=ui /ui/dist/JwLiterature.Ui/browser/index.html /ui-ok

# ── Imagem final ───────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl libgssapi-krb5-2 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=publish /publish ./
COPY --from=ui /ui/dist/JwLiterature.Ui/browser ./wwwroot
RUN mkdir /data && chown "$APP_UID:$APP_UID" /data
ENV ASPNETCORE_HTTP_PORTS=8080 \
    Backup__Directory=/data/backups \
    DataProtection__Directory=/data/keys
USER $APP_UID
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=40s --retries=3 \
    CMD curl -fsS -o /dev/null http://127.0.0.1:8080/health || exit 1
ENTRYPOINT ["dotnet", "JwLiterature.Api.dll"]
