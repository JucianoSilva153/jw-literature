using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JwLiterature.Api.Migrations
{
    /// <inheritdoc />
    public partial class Fase6_LimpezaIdiomas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Remove idiomas legados duplicados que não são referenciados por nenhum registo.
            migrationBuilder.Sql("""
                DELETE FROM "Idiomas" i
                WHERE i."Coordenado" = FALSE
                  AND NOT EXISTS (SELECT 1 FROM "Publicacoes" p WHERE p."IdiomaId" = i."Id")
                  AND NOT EXISTS (SELECT 1 FROM "Pedidos" p WHERE p."IdiomaId" = i."Id")
                  AND NOT EXISTS (SELECT 1 FROM "PedidosRecorrentes" p WHERE p."IdiomaId" = i."Id")
                  AND NOT EXISTS (SELECT 1 FROM "Remessas" r WHERE r."IdiomaId" = i."Id")
                  AND NOT EXISTS (SELECT 1 FROM "FechosMensais" f WHERE f."IdiomaId" = i."Id");
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {

        }
    }
}
