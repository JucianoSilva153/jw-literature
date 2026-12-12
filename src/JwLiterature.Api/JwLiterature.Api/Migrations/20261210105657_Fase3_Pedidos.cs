using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JwLiterature.Api.Migrations
{
    /// <inheritdoc />
    public partial class Fase3_Pedidos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PedidosRecorrentes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PublicacaoId = table.Column<Guid>(type: "uuid", nullable: false),
                    IdiomaId = table.Column<Guid>(type: "uuid", nullable: false),
                    Formato = table.Column<int>(type: "integer", nullable: false),
                    Edicao = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    Quantidade = table.Column<int>(type: "integer", nullable: false),
                    Periodicidade = table.Column<int>(type: "integer", nullable: false),
                    Ativo = table.Column<bool>(type: "boolean", nullable: false),
                    ProximoPedido = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UltimoPedido = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Observacoes = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PedidosRecorrentes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PedidosRecorrentes_Idiomas_IdiomaId",
                        column: x => x.IdiomaId,
                        principalTable: "Idiomas",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PedidosRecorrentes_Publicacoes_PublicacaoId",
                        column: x => x.PublicacaoId,
                        principalTable: "Publicacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "Pedidos",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Data = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    PublicacaoId = table.Column<Guid>(type: "uuid", nullable: true),
                    DescricaoLivre = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    IdiomaId = table.Column<Guid>(type: "uuid", nullable: true),
                    Quantidade = table.Column<int>(type: "integer", nullable: false),
                    QuantidadeRecebida = table.Column<int>(type: "integer", nullable: false),
                    Tipo = table.Column<int>(type: "integer", nullable: false),
                    Estado = table.Column<int>(type: "integer", nullable: false),
                    Solicitante = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    DataEnvioJW = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DataRececao = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Observacoes = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    RecorrenteId = table.Column<Guid>(type: "uuid", nullable: true),
                    CriadoPor = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    CanceladoEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CanceladoMotivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Pedidos", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Pedidos_Idiomas_IdiomaId",
                        column: x => x.IdiomaId,
                        principalTable: "Idiomas",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Pedidos_PedidosRecorrentes_RecorrenteId",
                        column: x => x.RecorrenteId,
                        principalTable: "PedidosRecorrentes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Pedidos_Publicacoes_PublicacaoId",
                        column: x => x.PublicacaoId,
                        principalTable: "Publicacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Pedidos_CanceladoEm",
                table: "Pedidos",
                column: "CanceladoEm");

            migrationBuilder.CreateIndex(
                name: "IX_Pedidos_Estado_Data",
                table: "Pedidos",
                columns: new[] { "Estado", "Data" });

            migrationBuilder.CreateIndex(
                name: "IX_Pedidos_IdiomaId",
                table: "Pedidos",
                column: "IdiomaId");

            migrationBuilder.CreateIndex(
                name: "IX_Pedidos_PublicacaoId_Data",
                table: "Pedidos",
                columns: new[] { "PublicacaoId", "Data" });

            migrationBuilder.CreateIndex(
                name: "IX_Pedidos_RecorrenteId",
                table: "Pedidos",
                column: "RecorrenteId");

            migrationBuilder.CreateIndex(
                name: "IX_PedidosRecorrentes_Ativo_ProximoPedido",
                table: "PedidosRecorrentes",
                columns: new[] { "Ativo", "ProximoPedido" });

            migrationBuilder.CreateIndex(
                name: "IX_PedidosRecorrentes_IdiomaId",
                table: "PedidosRecorrentes",
                column: "IdiomaId");

            migrationBuilder.CreateIndex(
                name: "IX_PedidosRecorrentes_PublicacaoId_IdiomaId_Formato",
                table: "PedidosRecorrentes",
                columns: new[] { "PublicacaoId", "IdiomaId", "Formato" },
                unique: true);

            // Migra assinaturas antigas para pedidos recorrentes.
            migrationBuilder.Sql("""
                INSERT INTO "PedidosRecorrentes"
                    ("Id", "PublicacaoId", "IdiomaId", "Formato", "Edicao", "Quantidade",
                     "Periodicidade", "Ativo", "ProximoPedido", "UltimoPedido", "Observacoes")
                SELECT a."Id", a."PublicacaoId",
                       COALESCE(p."IdiomaId", '11111111-1111-4111-8111-111111111103'),
                       COALESCE(p."Formato", 0),
                       p."Edicao",
                       a."Quantidade",
                       0, TRUE, NULL, NULL, NULL
                FROM "Assinaturas" a
                JOIN "Publicacoes" p ON p."Id" = a."PublicacaoId";
                """);

            // Migra pedidos especiais antigos para o novo registo de pedidos.
            migrationBuilder.Sql("""
                INSERT INTO "Pedidos"
                    ("Id", "Data", "PublicacaoId", "DescricaoLivre", "IdiomaId", "Quantidade",
                     "QuantidadeRecebida", "Tipo", "Estado", "Solicitante", "DataEnvioJW",
                     "DataRececao", "Observacoes", "RecorrenteId", "CriadoPor",
                     "CanceladoEm", "CanceladoMotivo")
                SELECT pe."Id", pe."DataPedido", pe."PublicacaoId", pe."DescricaoLivre",
                       p."IdiomaId",
                       1,
                       CASE pe."Estado" WHEN 1 THEN 1 WHEN 2 THEN 1 ELSE 0 END,
                       2,
                       CASE pe."Estado" WHEN 1 THEN 2 WHEN 2 THEN 3 ELSE 0 END,
                       pe."Publicador",
                       NULL, NULL, NULL, NULL, NULL,
                       pe."CanceladoEm", pe."CanceladoMotivo"
                FROM "PedidosEspeciais" pe
                LEFT JOIN "Publicacoes" p ON p."Id" = pe."PublicacaoId";
                """);

            migrationBuilder.DropTable(
                name: "Assinaturas");

            migrationBuilder.DropTable(
                name: "PedidosEspeciais");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Pedidos");

            migrationBuilder.DropTable(
                name: "PedidosRecorrentes");

            migrationBuilder.CreateTable(
                name: "Assinaturas",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PublicacaoId = table.Column<Guid>(type: "uuid", nullable: false),
                    Quantidade = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Assinaturas", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Assinaturas_Publicacoes_PublicacaoId",
                        column: x => x.PublicacaoId,
                        principalTable: "Publicacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PedidosEspeciais",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PublicacaoId = table.Column<Guid>(type: "uuid", nullable: true),
                    CanceladoEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CanceladoMotivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    DataAtualizacaoEstado = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    DataPedido = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    DescricaoLivre = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    Estado = table.Column<int>(type: "integer", nullable: false),
                    Publicador = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PedidosEspeciais", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PedidosEspeciais_Publicacoes_PublicacaoId",
                        column: x => x.PublicacaoId,
                        principalTable: "Publicacoes",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_Assinaturas_PublicacaoId",
                table: "Assinaturas",
                column: "PublicacaoId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PedidosEspeciais_CanceladoEm",
                table: "PedidosEspeciais",
                column: "CanceladoEm");

            migrationBuilder.CreateIndex(
                name: "IX_PedidosEspeciais_PublicacaoId",
                table: "PedidosEspeciais",
                column: "PublicacaoId");
        }
    }
}
