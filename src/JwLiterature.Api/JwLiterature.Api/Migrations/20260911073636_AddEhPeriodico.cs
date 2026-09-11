using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JwLiterature.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddEhPeriodico : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "EhPeriodico",
                table: "Publicacoes",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "EhPeriodico",
                table: "Publicacoes");
        }
    }
}
