using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JwLiterature.Api.Migrations
{
    /// <inheritdoc />
    public partial class Fase7_BalcaoDeposito : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "SaldoBalcao",
                table: "FechosMensaisItens",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "DiferencaBalcao",
                table: "ContagensFisicas",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "DiferencaDeposito",
                table: "ContagensFisicas",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "QuantidadeBalcao",
                table: "ContagensFisicas",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "QuantidadeDeposito",
                table: "ContagensFisicas",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "SaldoBalcaoCalculado",
                table: "ContagensFisicas",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "SaldoDepositoCalculado",
                table: "ContagensFisicas",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            // Compatibilidade: contagens antigas só tinham o total; assumir tudo no depósito.
            migrationBuilder.Sql("""
                UPDATE "ContagensFisicas"
                SET "QuantidadeDeposito" = "QuantidadeContada",
                    "SaldoDepositoCalculado" = "QuantidadeCalculadaNoMomento",
                    "DiferencaDeposito" = "Diferenca"
                WHERE "QuantidadeBalcao" = 0
                  AND "QuantidadeDeposito" = 0
                  AND "SaldoBalcaoCalculado" = 0
                  AND "SaldoDepositoCalculado" = 0;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "SaldoBalcao",
                table: "FechosMensaisItens");

            migrationBuilder.DropColumn(
                name: "DiferencaBalcao",
                table: "ContagensFisicas");

            migrationBuilder.DropColumn(
                name: "DiferencaDeposito",
                table: "ContagensFisicas");

            migrationBuilder.DropColumn(
                name: "QuantidadeBalcao",
                table: "ContagensFisicas");

            migrationBuilder.DropColumn(
                name: "QuantidadeDeposito",
                table: "ContagensFisicas");

            migrationBuilder.DropColumn(
                name: "SaldoBalcaoCalculado",
                table: "ContagensFisicas");

            migrationBuilder.DropColumn(
                name: "SaldoDepositoCalculado",
                table: "ContagensFisicas");
        }
    }
}
