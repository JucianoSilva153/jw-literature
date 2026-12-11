using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JwLiterature.Api.Migrations
{
    /// <inheritdoc />
    public partial class Fase5_Entregas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "EntregaId",
                table: "Movimentos",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "Ativa",
                table: "Congregacoes",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<string>(
                name: "Contacto",
                table: "Congregacoes",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EnderecoEntrega",
                table: "Congregacoes",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Observacoes",
                table: "Congregacoes",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Tipo",
                table: "Congregacoes",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "Entregas",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Data = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CongregacaoId = table.Column<Guid>(type: "uuid", nullable: false),
                    Sentido = table.Column<int>(type: "integer", nullable: false),
                    EntreguePor = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    Observacoes = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CriadoPor = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    CanceladoEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CanceladoMotivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Entregas", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Entregas_Congregacoes_CongregacaoId",
                        column: x => x.CongregacaoId,
                        principalTable: "Congregacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "EntregasItens",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    EntregaId = table.Column<Guid>(type: "uuid", nullable: false),
                    PublicacaoId = table.Column<Guid>(type: "uuid", nullable: false),
                    Quantidade = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EntregasItens", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EntregasItens_Entregas_EntregaId",
                        column: x => x.EntregaId,
                        principalTable: "Entregas",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_EntregasItens_Publicacoes_PublicacaoId",
                        column: x => x.PublicacaoId,
                        principalTable: "Publicacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Movimentos_EntregaId",
                table: "Movimentos",
                column: "EntregaId");

            migrationBuilder.CreateIndex(
                name: "IX_Congregacoes_Ativa",
                table: "Congregacoes",
                column: "Ativa");

            migrationBuilder.CreateIndex(
                name: "IX_Entregas_CanceladoEm",
                table: "Entregas",
                column: "CanceladoEm");

            migrationBuilder.CreateIndex(
                name: "IX_Entregas_CongregacaoId_Data",
                table: "Entregas",
                columns: new[] { "CongregacaoId", "Data" });

            migrationBuilder.CreateIndex(
                name: "IX_EntregasItens_EntregaId_PublicacaoId",
                table: "EntregasItens",
                columns: new[] { "EntregaId", "PublicacaoId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EntregasItens_PublicacaoId",
                table: "EntregasItens",
                column: "PublicacaoId");

            migrationBuilder.AddForeignKey(
                name: "FK_Movimentos_Entregas_EntregaId",
                table: "Movimentos",
                column: "EntregaId",
                principalTable: "Entregas",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Movimentos_Entregas_EntregaId",
                table: "Movimentos");

            migrationBuilder.DropTable(
                name: "EntregasItens");

            migrationBuilder.DropTable(
                name: "Entregas");

            migrationBuilder.DropIndex(
                name: "IX_Movimentos_EntregaId",
                table: "Movimentos");

            migrationBuilder.DropIndex(
                name: "IX_Congregacoes_Ativa",
                table: "Congregacoes");

            migrationBuilder.DropColumn(
                name: "EntregaId",
                table: "Movimentos");

            migrationBuilder.DropColumn(
                name: "Ativa",
                table: "Congregacoes");

            migrationBuilder.DropColumn(
                name: "Contacto",
                table: "Congregacoes");

            migrationBuilder.DropColumn(
                name: "EnderecoEntrega",
                table: "Congregacoes");

            migrationBuilder.DropColumn(
                name: "Observacoes",
                table: "Congregacoes");

            migrationBuilder.DropColumn(
                name: "Tipo",
                table: "Congregacoes");
        }
    }
}
