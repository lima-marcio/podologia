using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Podologia.Api.Auth;
using Podologia.Api.Data;
using Podologia.Api.Domain;
using Podologia.Api.Features.Appointments;

namespace Podologia.Api.Features.Cash;

public record SaveCashEntryDto(DateTime Date, CashEntryType Type, string Category, string? Description, decimal Amount);

public static class CashEndpoints
{
    public static void MapCash(this IEndpointRouteBuilder app)
    {
        var staff = new[] { Roles.Admin, Roles.Recepcao };
        var g = app.MapGroup("/api/cash").RequireAuthorization(p => p.RequireRole(staff));

        g.MapGet("/", async (DateTime from, DateTime to, AppDbContext db) =>
        {
            var entries = await db.CashEntries.Where(c => c.Date >= from && c.Date < to)
                .OrderByDescending(c => c.Date).ThenByDescending(c => c.Id).ToListAsync();
            var income = entries.Where(e => e.Type == CashEntryType.Income).Sum(e => e.Amount);
            var expense = entries.Where(e => e.Type == CashEntryType.Expense).Sum(e => e.Amount);
            var previous = await db.CashEntries.Where(c => c.Date < from)
                .SumAsync(c => c.Type == CashEntryType.Income ? c.Amount : -c.Amount);
            return Results.Ok(new { entries, totalIncome = income, totalExpense = expense, balance = income - expense,
                previousBalance = previous, finalBalance = previous + income - expense });
        });

        g.MapPost("/", async (SaveCashEntryDto dto, AppDbContext db) =>
        {
            if (dto.Amount <= 0) return Results.BadRequest(new { message = "O valor deve ser maior que zero." });
            if (string.IsNullOrWhiteSpace(dto.Category)) return Results.BadRequest(new { message = "Informe a categoria." });
            var e = new CashEntry { Date = dto.Date, Type = dto.Type, Category = dto.Category.Trim(), Description = dto.Description?.Trim(), Amount = dto.Amount };
            db.CashEntries.Add(e);
            await db.SaveChangesAsync();
            return Results.Created($"/api/cash/{e.Id}", e);
        });

        g.MapDelete("/{id:int}", async (int id, AppDbContext db) =>
        {
            var e = await db.CashEntries.FindAsync(id);
            if (e is null) return Results.NotFound();
            if (e.AppointmentId is not null)
                return Results.Conflict(new { message = "Lançamento gerado por consulta não pode ser excluído." });
            db.CashEntries.Remove(e);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        app.MapGet("/api/dashboard", async (ClaimsPrincipal user, AppDbContext db) =>
        {
            var isProf = user.Role() == Roles.Profissional;
            var uid = user.UserId();
            var today = DateTime.Today;
            var appts = db.Appointments.AsQueryable();
            if (isProf) appts = appts.Where(a => a.ProfessionalId == uid);
            var todayList = await appts.Where(a => a.Start >= today && a.Start < today.AddDays(1)).OrderBy(a => a.Start).ToView().ToListAsync();
            var now = DateTime.Now;
            var upcoming = await appts.Where(a => a.Start > now &&
                    (a.Status == AppointmentStatus.Scheduled || a.Status == AppointmentStatus.Confirmed))
                .OrderBy(a => a.Start).Take(10).ToView().ToListAsync();
            var lowStock = await db.Supplies.Where(s => s.Active && s.StockQuantity <= s.MinimumStock).OrderBy(s => s.Name).ToListAsync();
            object? month = null;
            if (!isProf)
            {
                var start = new DateTime(today.Year, today.Month, 1);
                var entries = db.CashEntries.Where(c => c.Date >= start && c.Date < start.AddMonths(1));
                var inc = await entries.Where(c => c.Type == CashEntryType.Income).SumAsync(c => c.Amount);
                var exp = await entries.Where(c => c.Type == CashEntryType.Expense).SumAsync(c => c.Amount);
                month = new { income = inc, expense = exp, balance = inc - exp };
            }
            return Results.Ok(new { today = todayList, upcoming, lowStock, month, patients = await db.Patients.CountAsync() });
        }).RequireAuthorization();
    }
}
