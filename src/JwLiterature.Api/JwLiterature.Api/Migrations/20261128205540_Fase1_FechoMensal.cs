using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JwLiterature.Api.Migrations
{
    /// <inheritdoc />
    public partial class Fase1_FechoMensal : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "FechosMensais",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Ano = table.Column<int>(type: "integer", nullable: false),
                    Mes = table.Column<int>(type: "integer", nullable: false),
                    IdiomaId = table.Column<Guid>(type: "uuid", nullable: false),
                    Estado = table.Column<int>(type: "integer", nullable: false),
                    DataCriacao = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    DataPronto = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DataEnvio = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Observacoes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    CriadoPor = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    CanceladoEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CanceladoMotivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FechosMensais", x => x.Id);
                    table.ForeignKey(
                        name: "FK_FechosMensais_Idiomas_IdiomaId",
                        column: x => x.IdiomaId,
                        principalTable: "Idiomas",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "FechosMensaisItens",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    FechoMensalId = table.Column<Guid>(type: "uuid", nullable: false),
                    PublicacaoId = table.Column<Guid>(type: "uuid", nullable: false),
                    StockAnterior = table.Column<int>(type: "integer", nullable: false),
                    Recebido = table.Column<int>(type: "integer", nullable: false),
                    Ajustes = table.Column<int>(type: "integer", nullable: false),
                    StockAtual = table.Column<int>(type: "integer", nullable: false),
                    StockAtualEditado = table.Column<bool>(type: "boolean", nullable: false),
                    SaidasRegistadas = table.Column<int>(type: "integer", nullable: false),
                    SaidasOficiais = table.Column<int>(type: "integer", nullable: false),
                    Divergencia = table.Column<int>(type: "integer", nullable: false),
                    Concluido = table.Column<bool>(type: "boolean", nullable: false),
                    Observacoes = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FechosMensaisItens", x => x.Id);
                    table.ForeignKey(
                        name: "FK_FechosMensaisItens_FechosMensais_FechoMensalId",
                        column: x => x.FechoMensalId,
                        principalTable: "FechosMensais",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_FechosMensaisItens_Publicacoes_PublicacaoId",
                        column: x => x.PublicacaoId,
                        principalTable: "Publicacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_FechosMensais_Ano_Mes_IdiomaId",
                table: "FechosMensais",
                columns: new[] { "Ano", "Mes", "IdiomaId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_FechosMensais_IdiomaId",
                table: "FechosMensais",
                column: "IdiomaId");

            migrationBuilder.CreateIndex(
                name: "IX_FechosMensaisItens_FechoMensalId_PublicacaoId",
                table: "FechosMensaisItens",
                columns: new[] { "FechoMensalId", "PublicacaoId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_FechosMensaisItens_PublicacaoId",
                table: "FechosMensaisItens",
                column: "PublicacaoId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "FechosMensaisItens");

            migrationBuilder.DropTable(
                name: "FechosMensais");
        }
    }
}
