using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JwLiterature.Api.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Congregacoes",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    Nome = table.Column<string>(type: "TEXT", maxLength: 200, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Congregacoes", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Publicacoes",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    Codigo = table.Column<string>(type: "TEXT", maxLength: 50, nullable: true),
                    Nome = table.Column<string>(type: "TEXT", maxLength: 200, nullable: false),
                    Idioma = table.Column<string>(type: "TEXT", maxLength: 50, nullable: false),
                    Categoria = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Publicacoes", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Assinaturas",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    PublicacaoId = table.Column<int>(type: "INTEGER", nullable: false),
                    Publicador = table.Column<string>(type: "TEXT", maxLength: 200, nullable: false),
                    Quantidade = table.Column<int>(type: "INTEGER", nullable: false),
                    DataAdesao = table.Column<DateTime>(type: "TEXT", nullable: false)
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
                name: "ContagensFisicas",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    Data = table.Column<DateTime>(type: "TEXT", nullable: false),
                    PublicacaoId = table.Column<int>(type: "INTEGER", nullable: false),
                    QuantidadeContada = table.Column<int>(type: "INTEGER", nullable: false),
                    QuantidadeCalculadaNoMomento = table.Column<int>(type: "INTEGER", nullable: false),
                    Diferenca = table.Column<int>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ContagensFisicas", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ContagensFisicas_Publicacoes_PublicacaoId",
                        column: x => x.PublicacaoId,
                        principalTable: "Publicacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Movimentos",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    Data = table.Column<DateTime>(type: "TEXT", nullable: false),
                    Tipo = table.Column<int>(type: "INTEGER", nullable: false),
                    PublicacaoId = table.Column<int>(type: "INTEGER", nullable: false),
                    CongregacaoId = table.Column<int>(type: "INTEGER", nullable: false),
                    Publicador = table.Column<string>(type: "TEXT", maxLength: 200, nullable: true),
                    Quantidade = table.Column<int>(type: "INTEGER", nullable: false),
                    Observacoes = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Movimentos", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Movimentos_Congregacoes_CongregacaoId",
                        column: x => x.CongregacaoId,
                        principalTable: "Congregacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Movimentos_Publicacoes_PublicacaoId",
                        column: x => x.PublicacaoId,
                        principalTable: "Publicacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PedidosEspeciais",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    PublicacaoId = table.Column<int>(type: "INTEGER", nullable: true),
                    DescricaoLivre = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    Publicador = table.Column<string>(type: "TEXT", maxLength: 200, nullable: false),
                    Estado = table.Column<int>(type: "INTEGER", nullable: false),
                    DataPedido = table.Column<DateTime>(type: "TEXT", nullable: false),
                    DataAtualizacaoEstado = table.Column<DateTime>(type: "TEXT", nullable: false)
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
                column: "PublicacaoId");

            migrationBuilder.CreateIndex(
                name: "IX_ContagensFisicas_PublicacaoId",
                table: "ContagensFisicas",
                column: "PublicacaoId");

            migrationBuilder.CreateIndex(
                name: "IX_Movimentos_CongregacaoId",
                table: "Movimentos",
                column: "CongregacaoId");

            migrationBuilder.CreateIndex(
                name: "IX_Movimentos_PublicacaoId",
                table: "Movimentos",
                column: "PublicacaoId");

            migrationBuilder.CreateIndex(
                name: "IX_PedidosEspeciais_PublicacaoId",
                table: "PedidosEspeciais",
                column: "PublicacaoId");

            migrationBuilder.CreateIndex(
                name: "IX_Publicacoes_Codigo",
                table: "Publicacoes",
                column: "Codigo",
                unique: true,
                filter: "\"Codigo\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Assinaturas");

            migrationBuilder.DropTable(
                name: "ContagensFisicas");

            migrationBuilder.DropTable(
                name: "Movimentos");

            migrationBuilder.DropTable(
                name: "PedidosEspeciais");

            migrationBuilder.DropTable(
                name: "Congregacoes");

            migrationBuilder.DropTable(
                name: "Publicacoes");
        }
    }
}
