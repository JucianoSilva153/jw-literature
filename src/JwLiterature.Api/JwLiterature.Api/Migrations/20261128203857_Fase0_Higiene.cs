using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JwLiterature.Api.Migrations
{
    /// <inheritdoc />
    public partial class Fase0_Higiene : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Movimentos_CongregacaoId",
                table: "Movimentos");

            migrationBuilder.DropIndex(
                name: "IX_Movimentos_PublicacaoId",
                table: "Movimentos");

            migrationBuilder.AddColumn<int>(
                name: "AlvoMeses",
                table: "Publicacoes",
                type: "integer",
                nullable: false,
                defaultValue: 3);

            migrationBuilder.AddColumn<bool>(
                name: "Ativo",
                table: "Publicacoes",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<string>(
                name: "Edicao",
                table: "Publicacoes",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "EhPedidoEspecial",
                table: "Publicacoes",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "Formato",
                table: "Publicacoes",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<Guid>(
                name: "IdiomaId",
                table: "Publicacoes",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "LocalArmazenamento",
                table: "Publicacoes",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "Simbolo",
                table: "Publicacoes",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TipoItem",
                table: "Publicacoes",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "CanceladoEm",
                table: "PedidosEspeciais",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CanceladoMotivo",
                table: "PedidosEspeciais",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "CanceladoEm",
                table: "Movimentos",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CanceladoMotivo",
                table: "Movimentos",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CriadoPor",
                table: "Movimentos",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Idiomas",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Nome = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Coordenado = table.Column<bool>(type: "boolean", nullable: false),
                    Ordem = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Idiomas", x => x.Id);
                });

            // Necessário antes dos INSERT ... ON CONFLICT ("Codigo").
            migrationBuilder.CreateIndex(
                name: "IX_Idiomas_Codigo",
                table: "Idiomas",
                column: "Codigo",
                unique: true);

            // Idiomas coordenados (IDs fixos, alinhados com DbInitializer).
            migrationBuilder.Sql("""
                INSERT INTO "Idiomas" ("Id", "Codigo", "Nome", "Coordenado", "Ordem") VALUES
                ('11111111-1111-4111-8111-111111111101', 'pt-AO', 'Português (Angola)', TRUE, 1),
                ('11111111-1111-4111-8111-111111111102', 'pt-BR', 'Português (Brasil)', TRUE, 2),
                ('11111111-1111-4111-8111-111111111103', 'pt-PT', 'Português (Portugal)', TRUE, 3)
                ON CONFLICT ("Codigo") DO NOTHING;
                """);

            // Idiomas antigos que não correspondam aos coordenados: criar como não coordenados.
            migrationBuilder.Sql("""
                INSERT INTO "Idiomas" ("Id", "Codigo", "Nome", "Coordenado", "Ordem")
                SELECT gen_random_uuid(), 'lg-' || left(md5(lower(trim(p."Idioma"))), 16), trim(p."Idioma"), FALSE, 99
                FROM "Publicacoes" p
                WHERE p."Idioma" IS NOT NULL AND trim(p."Idioma") <> ''
                  AND NOT EXISTS (
                      SELECT 1 FROM "Idiomas" i
                      WHERE lower(i."Nome") = lower(trim(p."Idioma"))
                         OR lower(i."Codigo") = lower(trim(p."Idioma"))
                  )
                GROUP BY trim(p."Idioma")
                ON CONFLICT ("Codigo") DO NOTHING;
                """);

            // Preencher IdiomaId a partir do texto legado.
            migrationBuilder.Sql("""
                UPDATE "Publicacoes" p
                SET "IdiomaId" = i."Id"
                FROM "Idiomas" i
                WHERE p."IdiomaId" IS NULL
                  AND (lower(trim(p."Idioma")) = lower(i."Nome")
                    OR lower(trim(p."Idioma")) = lower(i."Codigo"));
                """);

            migrationBuilder.CreateIndex(
                name: "IX_Publicacoes_IdiomaId_Ativo",
                table: "Publicacoes",
                columns: new[] { "IdiomaId", "Ativo" });

            migrationBuilder.CreateIndex(
                name: "IX_PedidosEspeciais_CanceladoEm",
                table: "PedidosEspeciais",
                column: "CanceladoEm");

            migrationBuilder.CreateIndex(
                name: "IX_Movimentos_CanceladoEm",
                table: "Movimentos",
                column: "CanceladoEm");

            migrationBuilder.CreateIndex(
                name: "IX_Movimentos_CongregacaoId_Data",
                table: "Movimentos",
                columns: new[] { "CongregacaoId", "Data" });

            migrationBuilder.CreateIndex(
                name: "IX_Movimentos_PublicacaoId_Data",
                table: "Movimentos",
                columns: new[] { "PublicacaoId", "Data" });

            migrationBuilder.AddForeignKey(
                name: "FK_Publicacoes_Idiomas_IdiomaId",
                table: "Publicacoes",
                column: "IdiomaId",
                principalTable: "Idiomas",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Publicacoes_Idiomas_IdiomaId",
                table: "Publicacoes");

            migrationBuilder.DropTable(
                name: "Idiomas");

            migrationBuilder.DropIndex(
                name: "IX_Publicacoes_IdiomaId_Ativo",
                table: "Publicacoes");

            migrationBuilder.DropIndex(
                name: "IX_PedidosEspeciais_CanceladoEm",
                table: "PedidosEspeciais");

            migrationBuilder.DropIndex(
                name: "IX_Movimentos_CanceladoEm",
                table: "Movimentos");

            migrationBuilder.DropIndex(
                name: "IX_Movimentos_CongregacaoId_Data",
                table: "Movimentos");

            migrationBuilder.DropIndex(
                name: "IX_Movimentos_PublicacaoId_Data",
                table: "Movimentos");

            migrationBuilder.DropColumn(
                name: "AlvoMeses",
                table: "Publicacoes");

            migrationBuilder.DropColumn(
                name: "Ativo",
                table: "Publicacoes");

            migrationBuilder.DropColumn(
                name: "Edicao",
                table: "Publicacoes");

            migrationBuilder.DropColumn(
                name: "EhPedidoEspecial",
                table: "Publicacoes");

            migrationBuilder.DropColumn(
                name: "Formato",
                table: "Publicacoes");

            migrationBuilder.DropColumn(
                name: "IdiomaId",
                table: "Publicacoes");

            migrationBuilder.DropColumn(
                name: "LocalArmazenamento",
                table: "Publicacoes");

            migrationBuilder.DropColumn(
                name: "Simbolo",
                table: "Publicacoes");

            migrationBuilder.DropColumn(
                name: "TipoItem",
                table: "Publicacoes");

            migrationBuilder.DropColumn(
                name: "CanceladoEm",
                table: "PedidosEspeciais");

            migrationBuilder.DropColumn(
                name: "CanceladoMotivo",
                table: "PedidosEspeciais");

            migrationBuilder.DropColumn(
                name: "CanceladoEm",
                table: "Movimentos");

            migrationBuilder.DropColumn(
                name: "CanceladoMotivo",
                table: "Movimentos");

            migrationBuilder.DropColumn(
                name: "CriadoPor",
                table: "Movimentos");

            migrationBuilder.CreateIndex(
                name: "IX_Movimentos_CongregacaoId",
                table: "Movimentos",
                column: "CongregacaoId");

            migrationBuilder.CreateIndex(
                name: "IX_Movimentos_PublicacaoId",
                table: "Movimentos",
                column: "PublicacaoId");
        }
    }
}
