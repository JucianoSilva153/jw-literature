using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JwLiterature.Api.Migrations
{
    /// <inheritdoc />
    public partial class Fase2_Remessas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "RemessaId",
                table: "Movimentos",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Remessas",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Numero = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    DataEnvio = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DataRececao = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DataCriacao = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CongregacaoId = table.Column<Guid>(type: "uuid", nullable: false),
                    IdiomaId = table.Column<Guid>(type: "uuid", nullable: true),
                    Estado = table.Column<int>(type: "integer", nullable: false),
                    MensagemBetel = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    Observacoes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    CriadoPor = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    CanceladoEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CanceladoMotivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Remessas", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Remessas_Congregacoes_CongregacaoId",
                        column: x => x.CongregacaoId,
                        principalTable: "Congregacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Remessas_Idiomas_IdiomaId",
                        column: x => x.IdiomaId,
                        principalTable: "Idiomas",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "RemessasItens",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RemessaId = table.Column<Guid>(type: "uuid", nullable: false),
                    PublicacaoId = table.Column<Guid>(type: "uuid", nullable: false),
                    QuantidadeEnviada = table.Column<int>(type: "integer", nullable: false),
                    QuantidadeRecebida = table.Column<int>(type: "integer", nullable: false),
                    Divergencia = table.Column<int>(type: "integer", nullable: false),
                    Observacao = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    Resolvida = table.Column<bool>(type: "boolean", nullable: false),
                    ResolvidaEm = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ResolvidaNota = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RemessasItens", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RemessasItens_Publicacoes_PublicacaoId",
                        column: x => x.PublicacaoId,
                        principalTable: "Publicacoes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_RemessasItens_Remessas_RemessaId",
                        column: x => x.RemessaId,
                        principalTable: "Remessas",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Movimentos_RemessaId",
                table: "Movimentos",
                column: "RemessaId");

            migrationBuilder.CreateIndex(
                name: "IX_Remessas_CongregacaoId",
                table: "Remessas",
                column: "CongregacaoId");

            migrationBuilder.CreateIndex(
                name: "IX_Remessas_Estado_DataEnvio",
                table: "Remessas",
                columns: new[] { "Estado", "DataEnvio" });

            migrationBuilder.CreateIndex(
                name: "IX_Remessas_IdiomaId",
                table: "Remessas",
                column: "IdiomaId");

            migrationBuilder.CreateIndex(
                name: "IX_Remessas_Numero",
                table: "Remessas",
                column: "Numero",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RemessasItens_PublicacaoId",
                table: "RemessasItens",
                column: "PublicacaoId");

            migrationBuilder.CreateIndex(
                name: "IX_RemessasItens_RemessaId_PublicacaoId",
                table: "RemessasItens",
                columns: new[] { "RemessaId", "PublicacaoId" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Movimentos_Remessas_RemessaId",
                table: "Movimentos",
                column: "RemessaId",
                principalTable: "Remessas",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Movimentos_Remessas_RemessaId",
                table: "Movimentos");

            migrationBuilder.DropTable(
                name: "RemessasItens");

            migrationBuilder.DropTable(
                name: "Remessas");

            migrationBuilder.DropIndex(
                name: "IX_Movimentos_RemessaId",
                table: "Movimentos");

            migrationBuilder.DropColumn(
                name: "RemessaId",
                table: "Movimentos");
        }
    }
}
