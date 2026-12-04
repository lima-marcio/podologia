using Microsoft.EntityFrameworkCore;

namespace Podologia.Api.Data;

/// <summary>
/// Travas pessimistas do PostgreSQL usadas dentro de transações para serializar operações concorrentes.
/// Em outros provedores (ex.: InMemory nos testes unitários) não fazem nada.
/// </summary>
public static class DbLocks
{
    private static bool IsPostgres(AppDbContext db) => db.Database.ProviderName == "Npgsql.EntityFrameworkCore.PostgreSQL";

    public static Task LockAppointmentAsync(this AppDbContext db, int id) => IsPostgres(db)
        ? db.Database.ExecuteSqlAsync($"SELECT 1 FROM \"Appointments\" WHERE \"Id\" = {id} FOR UPDATE")
        : Task.CompletedTask;

    /// <summary>Trava os insumos em ordem de Id para evitar deadlock.</summary>
    public static Task LockSuppliesAsync(this AppDbContext db, int[] ids) => IsPostgres(db) && ids.Length > 0
        ? db.Database.ExecuteSqlAsync($"SELECT 1 FROM \"Supplies\" WHERE \"Id\" = ANY({ids}) ORDER BY \"Id\" FOR UPDATE")
        : Task.CompletedTask;

    /// <summary>Serializa alterações de agenda de um mesmo profissional até o fim da transação.</summary>
    public static Task LockProfessionalScheduleAsync(this AppDbContext db, int professionalId) => IsPostgres(db)
        ? db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock(7001, {professionalId})")
        : Task.CompletedTask;

    /// <summary>Serializa a numeração de versões da anamnese de um paciente até o fim da transação.</summary>
    public static Task LockPatientAnamnesisAsync(this AppDbContext db, int patientId) => IsPostgres(db)
        ? db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock(7002, {patientId})")
        : Task.CompletedTask;
}
