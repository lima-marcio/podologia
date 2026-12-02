using Microsoft.EntityFrameworkCore;
using Podologia.Api.Common;
using Podologia.Api.Data;
using Podologia.Api.Domain;
using Podologia.Api.Features.Appointments;

namespace Podologia.Tests;

public class CompletionServiceTests
{
    private static (AppDbContext db, int apptId) Setup()
    {
        var db = TestDb.Seeded();
        db.Supplies.AddRange(
            new Supply { Id = 10, Name = "Lâmina", UnitCost = 2.50m, StockQuantity = 10 },
            new Supply { Id = 11, Name = "Algodão", UnitCost = 0.10m, StockQuantity = 1 });
        var appt = new Appointment { PatientId = 1, ProfessionalId = 1, ServiceId = 1, Price = 100m,
            Start = TestDb.Monday.ToDateTime(new TimeOnly(9, 0)), End = TestDb.Monday.ToDateTime(new TimeOnly(9, 30)) };
        db.Appointments.Add(appt);
        db.SaveChanges();
        return (db, appt.Id);
    }

    [Fact]
    public async Task Complete_CreatesIncome_AndDecrementsStock()
    {
        var (db, id) = Setup();
        var r = await new CompletionService(db).CompleteAsync(id, [new(10, 2)]);
        Assert.True(r.Ok);
        Assert.Equal(AppointmentStatus.Completed, db.Appointments.Find(id)!.Status);
        var income = Assert.Single(db.CashEntries);
        Assert.Equal(CashEntryType.Income, income.Type);
        Assert.Equal(100m, income.Amount);
        Assert.Equal(id, income.AppointmentId);
        Assert.Equal(8m, db.Supplies.Find(10)!.StockQuantity);
        var used = Assert.Single(db.AppointmentSupplies);
        Assert.Equal(2.50m, used.UnitCost);
        Assert.Equal(-2m, Assert.Single(db.StockMovements).Quantity);
    }

    [Fact]
    public async Task Complete_MergesDuplicateSupplyLines()
    {
        var (db, id) = Setup();
        Assert.True((await new CompletionService(db).CompleteAsync(id, [new(10, 1), new(10, 2)])).Ok);
        Assert.Equal(7m, db.Supplies.Find(10)!.StockQuantity);
        Assert.Equal(3m, Assert.Single(db.AppointmentSupplies).Quantity);
    }

    [Fact]
    public async Task Complete_Twice_ReturnsConflict_NoDuplicates()
    {
        var (db, id) = Setup();
        var svc = new CompletionService(db);
        Assert.True((await svc.CompleteAsync(id, [new(10, 1)])).Ok);
        var r = await svc.CompleteAsync(id, [new(10, 1)]);
        Assert.Equal(ErrorKind.Conflict, r.Error?.Kind);
        Assert.Single(db.CashEntries);
        Assert.Equal(9m, db.Supplies.Find(10)!.StockQuantity);
    }

    [Fact]
    public async Task Complete_InsufficientStock_ReturnsConflict_NothingSaved()
    {
        var (db, id) = Setup();
        var r = await new CompletionService(db).CompleteAsync(id, [new(10, 1), new(11, 5)]);
        Assert.Equal("InsufficientStock", r.Error?.Code);
        Assert.Contains("Algodão", r.Error!.Message);
        db.ChangeTracker.Clear();
        Assert.Empty(db.CashEntries);
        Assert.Equal(10m, (await db.Supplies.FindAsync(10))!.StockQuantity);
        Assert.Equal(AppointmentStatus.Scheduled, (await db.Appointments.FindAsync(id))!.Status);
    }

    [Fact]
    public async Task Complete_CanceledAppointment_ReturnsConflict()
    {
        var (db, id) = Setup();
        db.Appointments.Find(id)!.Status = AppointmentStatus.Canceled;
        db.SaveChanges();
        Assert.Equal(ErrorKind.Conflict, (await new CompletionService(db).CompleteAsync(id, [])).Error?.Kind);
    }

    [Fact]
    public async Task Complete_RejectsNonPositiveQuantity()
    {
        var (db, id) = Setup();
        Assert.Equal(ErrorKind.Validation, (await new CompletionService(db).CompleteAsync(id, [new(10, 0)])).Error?.Kind);
    }
}
