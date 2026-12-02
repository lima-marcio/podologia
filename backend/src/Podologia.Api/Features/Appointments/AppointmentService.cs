using Microsoft.EntityFrameworkCore;
using Podologia.Api.Common;
using Podologia.Api.Data;
using Podologia.Api.Domain;

namespace Podologia.Api.Features.Appointments;

public static class ScheduleRules
{
    public static readonly TimeOnly DayStart = new(6, 0);
    public static readonly TimeOnly DayEnd = new(21, 0);
    public const int SlotMinutes = 30;

    /// <summary>Horários de início possíveis: 06:00 .. 20:30, de 30 em 30 minutos.</summary>
    public static IReadOnlyList<TimeOnly> Slots()
    {
        var list = new List<TimeOnly>();
        for (var t = DayStart; t < DayEnd; t = t.AddMinutes(SlotMinutes)) list.Add(t);
        return list;
    }
}

public record CreateAppointmentDto(int PatientId, int ProfessionalId, int ServiceId, DateTime Start, string? Notes);

public class AppointmentService(AppDbContext db)
{
    private static readonly AppointmentStatus[] Inactive = [AppointmentStatus.Canceled, AppointmentStatus.NoShow];

    public Task<Result<Appointment>> CreateAsync(CreateAppointmentDto dto) => SaveAsync(null, dto);

    public Task<Result<Appointment>> UpdateAsync(int id, CreateAppointmentDto dto) => SaveAsync(id, dto);

    private async Task<Result<Appointment>> SaveAsync(int? id, CreateAppointmentDto dto)
    {
        Appointment? existing = null;
        if (id is not null)
        {
            existing = await db.Appointments.FindAsync(id.Value);
            if (existing is null) return Result<Appointment>.Fail(ErrorKind.NotFound, "NotFound", "Consulta não encontrada.");
            if (existing.Status is AppointmentStatus.Completed or AppointmentStatus.Canceled)
                return Result<Appointment>.Fail(ErrorKind.Conflict, "Locked", "Consulta concluída ou cancelada não pode ser alterada.");
        }

        if (!await db.Patients.AnyAsync(p => p.Id == dto.PatientId))
            return Result<Appointment>.Fail(ErrorKind.Validation, "PatientNotFound", "Paciente não encontrado.");
        var prof = await db.Users.FirstOrDefaultAsync(u => u.Id == dto.ProfessionalId && u.Active && u.Role == Roles.Profissional);
        if (prof is null) return Result<Appointment>.Fail(ErrorKind.Validation, "ProfessionalNotFound", "Profissional não encontrado ou inativo.");
        var service = await db.Services.FirstOrDefaultAsync(s => s.Id == dto.ServiceId);
        if (service is null || (!service.Active && existing?.ServiceId != service.Id))
            return Result<Appointment>.Fail(ErrorKind.Validation, "ServiceNotFound", "Serviço não encontrado ou inativo.");

        var start = DateTime.SpecifyKind(dto.Start, DateTimeKind.Unspecified);
        start = new DateTime(start.Year, start.Month, start.Day, start.Hour, start.Minute, 0);
        var end = start.AddMinutes(service.DurationMinutes);
        var startTime = TimeOnly.FromDateTime(start);

        if (start.Minute % ScheduleRules.SlotMinutes != 0)
            return Result<Appointment>.Fail(ErrorKind.Validation, "InvalidSlot", "O horário deve iniciar em intervalos de 30 minutos.");
        if (startTime < ScheduleRules.DayStart || end.Date != start.Date || TimeOnly.FromDateTime(end) > ScheduleRules.DayEnd)
            return Result<Appointment>.Fail(ErrorKind.Validation, "OutsideHours", "O atendimento deve ocorrer entre 06:00 e 21:00.");
        if (!prof.WorkDays.Contains((int)start.DayOfWeek))
            return Result<Appointment>.Fail(ErrorKind.Validation, "NotWorkDay", $"{prof.Name} não atende neste dia da semana.");

        await using var tx = await db.Database.BeginTransactionAsync();
        await db.LockProfessionalScheduleAsync(prof.Id);
        var conflict = await db.Appointments.AnyAsync(a =>
            a.ProfessionalId == prof.Id && a.Id != (id ?? 0) && !Inactive.Contains(a.Status) &&
            a.Start < end && start < a.End);
        if (conflict)
            return Result<Appointment>.Fail(ErrorKind.Conflict, "Conflict", $"{prof.Name} já possui consulta neste horário.");

        var appt = existing ?? new Appointment();
        if (existing is null || existing.ServiceId != service.Id) appt.Price = service.Price;
        appt.PatientId = dto.PatientId;
        appt.ProfessionalId = prof.Id;
        appt.ServiceId = service.Id;
        appt.Start = start;
        appt.End = end;
        appt.Notes = dto.Notes;
        if (existing is null) db.Appointments.Add(appt);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return Result<Appointment>.Success(appt);
    }

    public async Task<Result<Appointment>> SetStatusAsync(int id, AppointmentStatus status)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.LockAppointmentAsync(id);
        var appt = await db.Appointments.FindAsync(id);
        if (appt is null) return Result<Appointment>.Fail(ErrorKind.NotFound, "NotFound", "Consulta não encontrada.");
        await db.LockProfessionalScheduleAsync(appt.ProfessionalId);
        if (appt.Status == AppointmentStatus.Completed)
            return Result<Appointment>.Fail(ErrorKind.Conflict, "Locked", "Consulta concluída não pode mudar de status.");
        if (status == AppointmentStatus.Completed)
            return Result<Appointment>.Fail(ErrorKind.Validation, "UseComplete", "Use a ação de concluir consulta.");
        if (appt.Status is AppointmentStatus.Canceled or AppointmentStatus.NoShow && !Inactive.Contains(status))
        {
            var clash = await db.Appointments.AnyAsync(a => a.ProfessionalId == appt.ProfessionalId && a.Id != appt.Id &&
                !Inactive.Contains(a.Status) && a.Start < appt.End && appt.Start < a.End);
            if (clash) return Result<Appointment>.Fail(ErrorKind.Conflict, "Conflict", "O horário já foi ocupado por outra consulta.");
        }
        appt.Status = status;
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return Result<Appointment>.Success(appt);
    }
}
