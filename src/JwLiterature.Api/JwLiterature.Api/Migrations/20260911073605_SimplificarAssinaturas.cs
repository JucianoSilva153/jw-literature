using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JwLiterature.Api.Migrations
{
    /// <inheritdoc />
    public partial class SimplificarAssinaturas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Assinaturas_PublicacaoId",
                table: "Assinaturas");

            migrationBuilder.DropColumn(
                name: "DataAdesao",
                table: "Assinaturas");

            migrationBuilder.DropColumn(
                name: "Publicador",
                table: "Assinaturas");

            migrationBuilder.CreateIndex(
                name: "IX_Assinaturas_PublicacaoId",
                table: "Assinaturas",
                column: "PublicacaoId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Assinaturas_PublicacaoId",
                table: "Assinaturas");

            migrationBuilder.AddColumn<DateTime>(
                name: "DataAdesao",
                table: "Assinaturas",
                type: "TEXT",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<string>(
                name: "Publicador",
                table: "Assinaturas",
                type: "TEXT",
                maxLength: 200,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateIndex(
                name: "IX_Assinaturas_PublicacaoId",
                table: "Assinaturas",
                column: "PublicacaoId");
        }
    }
}
