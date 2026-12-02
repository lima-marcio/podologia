namespace Podologia.Api.Domain;

public static class Roles
{
    public const string Admin = "Admin";
    public const string Recepcao = "Recepcao";
    public const string Profissional = "Profissional";
    public static readonly string[] All = [Admin, Recepcao, Profissional];
}

public class User
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = Roles.Profissional;
    public bool Active { get; set; } = true;
    /// <summary>Dias da semana em que atende (0=Domingo .. 6=Sábado). Relevante para Profissional.</summary>
    public int[] WorkDays { get; set; } = [1, 2, 3, 4, 5];
}

public class Patient
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string? Cpf { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public DateOnly? BirthDate { get; set; }
    public string? Address { get; set; }
    public string? ClinicalNotes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.Now;
}

public class Service
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    public decimal Price { get; set; }
    public int DurationMinutes { get; set; } = 30;
    public bool Active { get; set; } = true;
}

public class Supply
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Unit { get; set; } = "un";
    public decimal UnitCost { get; set; }
    public decimal StockQuantity { get; set; }
    public decimal MinimumStock { get; set; }
    public bool Active { get; set; } = true;
}

public enum AppointmentStatus { Scheduled, Confirmed, Completed, Canceled, NoShow }

public class Appointment
{
    public int Id { get; set; }
    public int PatientId { get; set; }
    public Patient? Patient { get; set; }
    public int ProfessionalId { get; set; }
    public User? Professional { get; set; }
    public int ServiceId { get; set; }
    public Service? Service { get; set; }
    public DateTime Start { get; set; }
    public DateTime End { get; set; }
    public AppointmentStatus Status { get; set; } = AppointmentStatus.Scheduled;
    public decimal Price { get; set; }
    public string? Notes { get; set; }
    public List<AppointmentSupply> Supplies { get; set; } = [];
}

public class AppointmentSupply
{
    public int Id { get; set; }
    public int AppointmentId { get; set; }
    public int SupplyId { get; set; }
    public Supply? Supply { get; set; }
    public decimal Quantity { get; set; }
    public decimal UnitCost { get; set; }
}

public class FollowUp
{
    public int Id { get; set; }
    public int PatientId { get; set; }
    public int? AppointmentId { get; set; }
    public int ProfessionalId { get; set; }
    public User? Professional { get; set; }
    public DateTime Date { get; set; } = DateTime.Now;
    public string Description { get; set; } = "";
}

public enum CashEntryType { Income, Expense }

public class CashEntry
{
    public int Id { get; set; }
    public DateTime Date { get; set; } = DateTime.Now;
    public CashEntryType Type { get; set; }
    public string Category { get; set; } = "";
    public string? Description { get; set; }
    public decimal Amount { get; set; }
    public int? AppointmentId { get; set; }
}

public class StockMovement
{
    public int Id { get; set; }
    public int SupplyId { get; set; }
    public DateTime Date { get; set; } = DateTime.Now;
    /// <summary>Positivo = entrada, negativo = saída.</summary>
    public decimal Quantity { get; set; }
    public string Reason { get; set; } = "";
    public int? AppointmentId { get; set; }
}
