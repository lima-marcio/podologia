using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using System.Text.Json.Serialization;
using Podologia.Api.Domain;
using Podologia.Api.Features.Anamnesis;

namespace Podologia.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<Service> Services => Set<Service>();
    public DbSet<Supply> Supplies => Set<Supply>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<AppointmentSupply> AppointmentSupplies => Set<AppointmentSupply>();
    public DbSet<FollowUp> FollowUps => Set<FollowUp>();
    public DbSet<CashEntry> CashEntries => Set<CashEntry>();
    public DbSet<StockMovement> StockMovements => Set<StockMovement>();
    public DbSet<AnamnesisRecord> Anamneses => Set<AnamnesisRecord>();

    /// <summary>Serialização do conteúdo da anamnese (coluna jsonb), com enums como texto.</summary>
    private static readonly JsonSerializerOptions ContentJson = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    protected override void ConfigureConventions(ModelConfigurationBuilder b)
    {
        b.Properties<decimal>().HavePrecision(12, 2);
        b.Properties<DateTime>().HaveColumnType("timestamp without time zone");
    }

    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Entity<User>().HasIndex(u => u.Email).IsUnique();
        m.Entity<User>().Property(u => u.Name).HasMaxLength(150);
        m.Entity<User>().Property(u => u.Email).HasMaxLength(200);
        m.Entity<Patient>().Property(p => p.Name).HasMaxLength(150);
        m.Entity<Patient>().HasIndex(p => p.Name);
        m.Entity<Supply>().Property(s => s.StockQuantity).HasPrecision(12, 3);
        m.Entity<Supply>().Property(s => s.MinimumStock).HasPrecision(12, 3);
        m.Entity<AppointmentSupply>().Property(s => s.Quantity).HasPrecision(12, 3);
        m.Entity<StockMovement>().Property(s => s.Quantity).HasPrecision(12, 3);
        m.Entity<Appointment>().HasIndex(a => new { a.ProfessionalId, a.Start });
        m.Entity<Appointment>().HasMany(a => a.Supplies).WithOne().HasForeignKey(s => s.AppointmentId);
        m.Entity<Appointment>().Property(a => a.Status).HasConversion<string>().HasMaxLength(20);
        m.Entity<CashEntry>().Property(c => c.Type).HasConversion<string>().HasMaxLength(10);
        m.Entity<CashEntry>().HasIndex(c => c.Date);
        // Garante no banco um único lançamento automático por consulta.
        m.Entity<CashEntry>().HasIndex(c => c.AppointmentId).IsUnique().HasFilter("\"AppointmentId\" IS NOT NULL");

        var anamnesis = m.Entity<AnamnesisRecord>();
        anamnesis.ToTable("Anamneses");
        anamnesis.HasIndex(a => new { a.PatientId, a.Version }).IsUnique();
        // Histórico clínico nunca é apagado em cascata.
        anamnesis.HasOne(a => a.Patient).WithMany().HasForeignKey(a => a.PatientId).OnDelete(DeleteBehavior.Restrict);
        anamnesis.HasOne(a => a.Professional).WithMany().HasForeignKey(a => a.ProfessionalId).OnDelete(DeleteBehavior.Restrict);
        anamnesis.Property(a => a.Content)
            .HasColumnType("jsonb")
            .HasConversion(
                v => JsonSerializer.Serialize(v, ContentJson),
                s => JsonSerializer.Deserialize<AnamnesisContent>(s, ContentJson)!);
    }
}
