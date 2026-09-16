# syntax=docker/dockerfile:1

# ───────────────────────────── UI (Angular) ─────────────────────────────
FROM node:22-alpine AS ui
WORKDIR /ui
RUN npm install -g npm@11.6.2
COPY src/JwLiterature.Ui/package.json src/JwLiterature.Ui/package-lock.json ./
RUN npm ci
COPY src/JwLiterature.Ui/ ./
RUN npm run build

# ───────────────────────────── API (.NET) ──────────────────────────────
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/JwLiterature.Api/JwLiterature.Api/JwLiterature.Api.csproj ./
RUN dotnet restore "JwLiterature.Api.csproj"
COPY src/JwLiterature.Api/JwLiterature.Api/ ./
RUN dotnet publish "JwLiterature.Api.csproj" -c Release -o /app/publish --no-restore

# ───────────────────────────── Runtime ─────────────────────────────────
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgssapi-krb5-2 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/publish .
COPY --from=ui /ui/dist/JwLiterature.Ui/browser ./wwwroot

ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://+:${PORT:-8080} exec dotnet JwLiterature.Api.dll"]
