using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Podologia.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class UniqueCashEntryPerAppointment : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_CashEntries_AppointmentId",
                table: "CashEntries",
                column: "AppointmentId",
                unique: true,
                filter: "\"AppointmentId\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CashEntries_AppointmentId",
                table: "CashEntries");
        }
    }
}
