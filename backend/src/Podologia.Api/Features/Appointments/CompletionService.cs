using Microsoft.EntityFrameworkCore;
using Podologia.Api.Common;
using Podologia.Api.Data;
using Podologia.Api.Domain;

namespace Podologia.Api.Features.Appointments;

public record SupplyUsage(int SupplyId, decimal Quantity);

/// <summary>Conclui a consulta: registra insumos usados, baixa o estoque e lança a receita no caixa, tudo ou nada.</summary>
public class CompletionService(AppDbContext db)
{
    public async Task<Result<Appointment>> CompleteAsync(int appointmentId, IReadOnlyList<SupplyUsage> supplies, string? followUp = null)
    {
        if (supplies.Any(s => s.Quantity <= 0))
            return Result<Appointment>.Fail(ErrorKind.Validation, "InvalidQuantity", "A quantidade de cada insumo deve ser maior que zero.");

        var usage = supplies.GroupBy(s => s.SupplyId)
            .Select(g => new SupplyUsage(g.Key, g.Sum(x => x.Quantity))).ToList();

        await using var tx = await db.Database.BeginTransactionAsync();
        await db.LockAppointmentAsync(appointmentId);
        await db.LockSuppliesAsync(usage.Select(u => u.SupplyId).Order().ToArray());

        var appt = await db.Appointments.Include(a => a.Patient).Include(a => a.Service)
            .FirstOrDefaultAsync(a => a.Id == appointmentId);
        if (appt is null) return Result<Appointment>.Fail(ErrorKind.NotFound, "NotFound", "Consulta não encontrada.");
        if (appt.Status is AppointmentStatus.Completed or AppointmentStatus.Canceled or AppointmentStatus.NoShow)
            return Result<Appointment>.Fail(ErrorKind.Conflict, "InvalidStatus", "Somente consultas agendadas ou confirmadas podem ser concluídas.");

        var ids = usage.Select(u => u.SupplyId).ToList();
        var stock = await db.Supplies.Where(s => ids.Contains(s.Id)).ToDictionaryAsync(s => s.Id);
        foreach (var u in usage)
        {
            if (!stock.TryGetValue(u.SupplyId, out var s))
                return Result<Appointment>.Fail(ErrorKind.Validation, "SupplyNotFound", $"Insumo {u.SupplyId} não encontrado.");
            if (s.StockQuantity < u.Quantity)
                return Result<Appointment>.Fail(ErrorKind.Conflict, "InsufficientStock",
                    $"Estoque insuficiente de {s.Name}: disponível {s.StockQuantity:0.###} {s.Unit}, solicitado {u.Quantity:0.###}.");
        }

        var now = DateTime.Now;
        foreach (var u in usage)
        {
            var s = stock[u.SupplyId];
            s.StockQuantity -= u.Quantity;
            db.AppointmentSupplies.Add(new AppointmentSupply { AppointmentId = appt.Id, SupplyId = s.Id, Quantity = u.Quantity, UnitCost = s.UnitCost });
            db.StockMovements.Add(new StockMovement { SupplyId = s.Id, Date = now, Quantity = -u.Quantity, Reason = "Consulta", AppointmentId = appt.Id });
        }

        appt.Status = AppointmentStatus.Completed;
        db.CashEntries.Add(new CashEntry
        {
            Date = now,
            Type = CashEntryType.Income,
            Category = "Atendimento",
            Description = $"{appt.Service?.Name} - {appt.Patient?.Name}",
            Amount = appt.Price,
            AppointmentId = appt.Id,
        });
        if (!string.IsNullOrWhiteSpace(followUp))
            db.FollowUps.Add(new FollowUp { PatientId = appt.PatientId, AppointmentId = appt.Id, ProfessionalId = appt.ProfessionalId,
                Date = now, Description = followUp.Trim() });

        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return Result<Appointment>.Success(appt);
    }
}
