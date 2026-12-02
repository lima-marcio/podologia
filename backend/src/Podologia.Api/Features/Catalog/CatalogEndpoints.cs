using Microsoft.EntityFrameworkCore;
using Podologia.Api.Data;
using Podologia.Api.Domain;

namespace Podologia.Api.Features.Catalog;

public record SaveServiceDto(string Name, string? Description, decimal Price, int DurationMinutes, bool Active);
public record SaveSupplyDto(string Name, string Unit, decimal UnitCost, decimal MinimumStock, bool Active, decimal? InitialStock);
public record PurchaseDto(decimal Quantity, decimal UnitCost, bool RegisterExpense, DateTime? Date);
public record AdjustDto(decimal NewQuantity, string? Reason);

/// <summary>Serviços (tratamentos) e insumos.</summary>
public static class CatalogEndpoints
{
    public static void MapCatalog(this IEndpointRouteBuilder app)
    {
        var staff = new[] { Roles.Admin, Roles.Recepcao };

        var s = app.MapGroup("/api/services").RequireAuthorization();
        s.MapGet("/", async (bool? activeOnly, AppDbContext db) =>
            await db.Services.Where(x => activeOnly != true || x.Active).OrderBy(x => x.Name).ToListAsync());
        s.MapPost("/", async (SaveServiceDto dto, AppDbContext db) =>
        {
            if (ValidateService(dto) is { } err) return Results.BadRequest(new { message = err });
            var x = new Service();
            ApplyService(x, dto);
            db.Services.Add(x);
            await db.SaveChangesAsync();
            return Results.Created($"/api/services/{x.Id}", x);
        }).RequireAuthorization(p => p.RequireRole(staff));
        s.MapPut("/{id:int}", async (int id, SaveServiceDto dto, AppDbContext db) =>
        {
            var x = await db.Services.FindAsync(id);
            if (x is null) return Results.NotFound();
            if (ValidateService(dto) is { } err) return Results.BadRequest(new { message = err });
            ApplyService(x, dto);
            await db.SaveChangesAsync();
            return Results.Ok(x);
        }).RequireAuthorization(p => p.RequireRole(staff));
        s.MapDelete("/{id:int}", async (int id, AppDbContext db) =>
        {
            var x = await db.Services.FindAsync(id);
            if (x is null) return Results.NotFound();
            if (await db.Appointments.AnyAsync(a => a.ServiceId == id))
                return Results.Conflict(new { message = "Serviço já usado em consultas. Desative-o em vez de excluir." });
            db.Services.Remove(x);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(p => p.RequireRole(staff));

        var i = app.MapGroup("/api/supplies").RequireAuthorization();
        i.MapGet("/", async (bool? activeOnly, AppDbContext db) =>
            await db.Supplies.Where(x => activeOnly != true || x.Active).OrderBy(x => x.Name).ToListAsync());
        i.MapGet("/{id:int}/movements", async (int id, AppDbContext db) =>
            await db.StockMovements.Where(m => m.SupplyId == id).OrderByDescending(m => m.Date).Take(200).ToListAsync());
        i.MapPost("/", async (SaveSupplyDto dto, AppDbContext db) =>
        {
            if (ValidateSupply(dto) is { } err) return Results.BadRequest(new { message = err });
            if (dto.InitialStock < 0) return Results.BadRequest(new { message = "Estoque inicial inválido." });
            var x = new Supply();
            ApplySupply(x, dto);
            x.StockQuantity = dto.InitialStock ?? 0;
            db.Supplies.Add(x);
            await db.SaveChangesAsync();
            if (x.StockQuantity > 0)
            {
                db.StockMovements.Add(new StockMovement { SupplyId = x.Id, Quantity = x.StockQuantity, Reason = "Estoque inicial" });
                await db.SaveChangesAsync();
            }
            return Results.Created($"/api/supplies/{x.Id}", x);
        }).RequireAuthorization(p => p.RequireRole(staff));
        i.MapPut("/{id:int}", async (int id, SaveSupplyDto dto, AppDbContext db) =>
        {
            var x = await db.Supplies.FindAsync(id);
            if (x is null) return Results.NotFound();
            if (ValidateSupply(dto) is { } err) return Results.BadRequest(new { message = err });
            ApplySupply(x, dto);
            await db.SaveChangesAsync();
            return Results.Ok(x);
        }).RequireAuthorization(p => p.RequireRole(staff));
        i.MapPost("/{id:int}/purchase", async (int id, PurchaseDto dto, AppDbContext db) =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();
            await db.LockSuppliesAsync([id]);
            var x = await db.Supplies.FindAsync(id);
            if (x is null) return Results.NotFound();
            if (dto.Quantity <= 0 || dto.UnitCost < 0) return Results.BadRequest(new { message = "Quantidade e valor devem ser positivos." });
            var date = dto.Date ?? DateTime.Now;
            x.StockQuantity += dto.Quantity;
            x.UnitCost = dto.UnitCost;
            db.StockMovements.Add(new StockMovement { SupplyId = id, Date = date, Quantity = dto.Quantity, Reason = "Compra" });
            if (dto.RegisterExpense && dto.Quantity * dto.UnitCost > 0)
                db.CashEntries.Add(new CashEntry { Date = date, Type = CashEntryType.Expense, Category = "Insumos",
                    Description = $"Compra de {dto.Quantity:0.###} {x.Unit} de {x.Name}", Amount = Math.Round(dto.Quantity * dto.UnitCost, 2) });
            await db.SaveChangesAsync();
            await tx.CommitAsync();
            return Results.Ok(x);
        }).RequireAuthorization(p => p.RequireRole(staff));
        i.MapPost("/{id:int}/adjust", async (int id, AdjustDto dto, AppDbContext db) =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();
            await db.LockSuppliesAsync([id]);
            var x = await db.Supplies.FindAsync(id);
            if (x is null) return Results.NotFound();
            if (dto.NewQuantity < 0) return Results.BadRequest(new { message = "Quantidade inválida." });
            var diff = dto.NewQuantity - x.StockQuantity;
            if (diff != 0)
            {
                x.StockQuantity = dto.NewQuantity;
                db.StockMovements.Add(new StockMovement { SupplyId = id, Quantity = diff, Reason = string.IsNullOrWhiteSpace(dto.Reason) ? "Ajuste" : $"Ajuste: {dto.Reason.Trim()}" });
                await db.SaveChangesAsync();
                await tx.CommitAsync();
            }
            return Results.Ok(x);
        }).RequireAuthorization(p => p.RequireRole(staff));
        i.MapDelete("/{id:int}", async (int id, AppDbContext db) =>
        {
            var x = await db.Supplies.FindAsync(id);
            if (x is null) return Results.NotFound();
            if (await db.AppointmentSupplies.AnyAsync(a => a.SupplyId == id))
                return Results.Conflict(new { message = "Insumo já usado em consultas. Desative-o em vez de excluir." });
            db.StockMovements.RemoveRange(db.StockMovements.Where(m => m.SupplyId == id));
            db.Supplies.Remove(x);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(p => p.RequireRole(staff));
    }

    private static string? ValidateService(SaveServiceDto d)
    {
        if (string.IsNullOrWhiteSpace(d.Name)) return "Informe o nome do serviço.";
        if (d.Price < 0) return "Valor inválido.";
        if (d.DurationMinutes < 30 || d.DurationMinutes % 30 != 0 || d.DurationMinutes > 900) return "A duração deve ser múltipla de 30 minutos.";
        return null;
    }

    private static void ApplyService(Service x, SaveServiceDto d)
    {
        x.Name = d.Name.Trim(); x.Description = d.Description?.Trim(); x.Price = d.Price; x.DurationMinutes = d.DurationMinutes; x.Active = d.Active;
    }

    private static string? ValidateSupply(SaveSupplyDto d)
    {
        if (string.IsNullOrWhiteSpace(d.Name)) return "Informe o nome do insumo.";
        if (string.IsNullOrWhiteSpace(d.Unit)) return "Informe a unidade.";
        if (d.UnitCost < 0 || d.MinimumStock < 0) return "Valores não podem ser negativos.";
        return null;
    }

    private static void ApplySupply(Supply x, SaveSupplyDto d)
    {
        x.Name = d.Name.Trim(); x.Unit = d.Unit.Trim(); x.UnitCost = d.UnitCost; x.MinimumStock = d.MinimumStock; x.Active = d.Active;
    }
}
