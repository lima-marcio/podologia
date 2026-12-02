using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Podologia.Api.Data;
using Podologia.Api.Domain;

namespace Podologia.Tests;

public static class TestDb
{
    public static AppDbContext Create()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        return new AppDbContext(options);
    }

    /// <summary>Seed básico: profissionais 1 e 2 (seg-sex), paciente 1, serviço 1 (30 min, R$ 100), serviço 2 (60 min, R$ 150).</summary>
    public static AppDbContext Seeded()
    {
        var db = Create();
        db.Users.AddRange(
            new User { Id = 1, Name = "Ana", Email = "ana@x", Role = Roles.Profissional, WorkDays = [1, 2, 3, 4, 5] },
            new User { Id = 2, Name = "Bia", Email = "bia@x", Role = Roles.Profissional, WorkDays = [1, 2, 3, 4, 5] });
        db.Patients.Add(new Patient { Id = 1, Name = "Paciente" });
        db.Services.AddRange(
            new Service { Id = 1, Name = "Podoprofilaxia", Price = 100m, DurationMinutes = 30 },
            new Service { Id = 2, Name = "Unha encravada", Price = 150m, DurationMinutes = 60 });
        db.SaveChanges();
        return db;
    }

    /// <summary>Segunda-feira, 07/12/2026.</summary>
    public static readonly DateOnly Monday = new(2026, 12, 7);
}
