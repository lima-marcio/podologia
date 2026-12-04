using Microsoft.EntityFrameworkCore;
using Podologia.Api.Data;
using Podologia.Api.Domain;
using Podologia.Api.Features.Anamnesis;
using Podologia.Api.Features.Appointments;

namespace Podologia.Tests;

/// <summary>
/// Testes de integração em PostgreSQL real. Rodam quando a variável PODOLOGIA_TEST_DB contém uma connection string
/// (o banco informado é recriado). Sem a variável, os testes retornam sem verificar nada.
/// </summary>
public class PostgresConcurrencyTests
{
    private static readonly string? Conn = Environment.GetEnvironmentVariable("PODOLOGIA_TEST_DB");
    private static readonly SemaphoreSlim Gate = new(1, 1);

    private static AppDbContext NewContext() =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(Conn).Options);

    private static async Task ResetAsync()
    {
        await using var db = NewContext();
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
        db.Users.Add(new User { Id = 100, Name = "Ana", Email = "ana@x", Role = Roles.Profissional, WorkDays = [1, 2, 3, 4, 5] });
        db.Patients.Add(new Patient { Id = 100, Name = "Paciente" });
        db.Services.Add(new Service { Id = 100, Name = "Serviço", Price = 100m, DurationMinutes = 30 });
        db.Supplies.Add(new Supply { Id = 100, Name = "Lâmina", UnitCost = 1m, StockQuantity = 10 });
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task ConcurrentComplete_RecordsCashAndStockOnce()
    {
        if (Conn is null) return;
        await Gate.WaitAsync();
        try
        {
            await ResetAsync();
            int id;
            await using (var db = NewContext())
            {
                var a = new Appointment { PatientId = 100, ProfessionalId = 100, ServiceId = 100, Price = 100m,
                    Start = TestDb.Monday.ToDateTime(new TimeOnly(9, 0)), End = TestDb.Monday.ToDateTime(new TimeOnly(9, 30)) };
                db.Appointments.Add(a);
                await db.SaveChangesAsync();
                id = a.Id;
            }

            var tasks = Enumerable.Range(0, 6).Select(async _ =>
            {
                await using var db = NewContext();
                return await new CompletionService(db).CompleteAsync(id, [new SupplyUsage(100, 2)]);
            }).ToList();
            var results = await Task.WhenAll(tasks);

            Assert.Equal(1, results.Count(r => r.Ok));
            await using var check = NewContext();
            Assert.Equal(1, await check.CashEntries.CountAsync(c => c.AppointmentId == id));
            Assert.Equal(8m, (await check.Supplies.SingleAsync(s => s.Id == 100)).StockQuantity);
            Assert.Equal(1, await check.StockMovements.CountAsync(m => m.AppointmentId == id));
        }
        finally { Gate.Release(); }
    }

    [Fact]
    public async Task ConcurrentCompletes_OfDifferentAppointments_NeverOversellStock()
    {
        if (Conn is null) return;
        await Gate.WaitAsync();
        try
        {
            await ResetAsync();
            var ids = new List<int>();
            await using (var db = NewContext())
            {
                for (var i = 0; i < 6; i++)
                {
                    var start = TestDb.Monday.ToDateTime(new TimeOnly(8 + i, 0));
                    var a = new Appointment { PatientId = 100, ProfessionalId = 100, ServiceId = 100, Price = 100m, Start = start, End = start.AddMinutes(30) };
                    db.Appointments.Add(a);
                    await db.SaveChangesAsync();
                    ids.Add(a.Id);
                }
            }

            // 6 consultas x 3 unidades = 18 > 10 em estoque: no máximo 3 podem concluir.
            var results = await Task.WhenAll(ids.Select(async id =>
            {
                await using var db = NewContext();
                return await new CompletionService(db).CompleteAsync(id, [new SupplyUsage(100, 3)]);
            }));

            await using var check = NewContext();
            var stock = (await check.Supplies.SingleAsync(s => s.Id == 100)).StockQuantity;
            Assert.Equal(3, results.Count(r => r.Ok));
            Assert.Equal(1m, stock);
            Assert.Equal(-9m, await check.StockMovements.Where(m => m.SupplyId == 100).SumAsync(m => m.Quantity));
        }
        finally { Gate.Release(); }
    }

    [Fact]
    public async Task ConcurrentBookings_SameSlot_OnlyOneSucceeds()
    {
        if (Conn is null) return;
        await Gate.WaitAsync();
        try
        {
            await ResetAsync();
            var start = TestDb.Monday.ToDateTime(new TimeOnly(10, 0));
            var results = await Task.WhenAll(Enumerable.Range(0, 6).Select(async _ =>
            {
                await using var db = NewContext();
                return await new AppointmentService(db).CreateAsync(new CreateAppointmentDto(100, 100, 100, start, null));
            }));

            Assert.Equal(1, results.Count(r => r.Ok));
            await using var check = NewContext();
            Assert.Equal(1, await check.Appointments.CountAsync(a => a.Start == start));
        }
        finally { Gate.Release(); }
    }

    [Fact]
    public async Task ConcurrentAnamnesis_GetsDistinctVersions()
    {
        if (Conn is null) return;
        await Gate.WaitAsync();
        try
        {
            await ResetAsync();
            var results = await Task.WhenAll(Enumerable.Range(0, 6).Select(async _ =>
            {
                await using var db = NewContext();
                return await new AnamnesisService(db).CreateVersionAsync(100, 100, new SaveAnamnesisDto(AnamnesisServiceTests.Sample(), true));
            }));

            Assert.All(results, r => Assert.True(r.Ok, r.Error?.Message));
            Assert.Equal([1, 2, 3, 4, 5, 6], results.Select(r => r.Value!.Version).Order());
        }
        finally { Gate.Release(); }
    }
}