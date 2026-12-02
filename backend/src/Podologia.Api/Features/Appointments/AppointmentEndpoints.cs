using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Podologia.Api.Auth;
using Podologia.Api.Common;
using Podologia.Api.Data;
using Podologia.Api.Domain;

namespace Podologia.Api.Features.Appointments;

public record AppointmentSupplyView(int SupplyId, string SupplyName, string Unit, decimal Quantity, decimal UnitCost);

public record AppointmentView(int Id, int PatientId, string PatientName, string? PatientPhone, int ProfessionalId, string ProfessionalName,
    int ServiceId, string ServiceName, DateTime Start, DateTime End, AppointmentStatus Status, decimal Price, string? Notes,
    List<AppointmentSupplyView> Supplies, decimal SuppliesCost);

public record StatusDto(AppointmentStatus Status);
public record CompleteDto(List<SupplyUsage>? Supplies, string? FollowUp);

public static class AppointmentEndpoints
{
    public static IQueryable<AppointmentView> ToView(this IQueryable<Appointment> q) => q.Select(a => new AppointmentView(
        a.Id, a.PatientId, a.Patient!.Name, a.Patient.Phone, a.ProfessionalId, a.Professional!.Name,
        a.ServiceId, a.Service!.Name, a.Start, a.End, a.Status, a.Price, a.Notes,
        a.Supplies.Select(s => new AppointmentSupplyView(s.SupplyId, s.Supply!.Name, s.Supply.Unit, s.Quantity, s.UnitCost)).ToList(),
        a.Supplies.Sum(s => s.Quantity * s.UnitCost)));

    private static readonly AppointmentStatus[] Open = [AppointmentStatus.Scheduled, AppointmentStatus.Confirmed];

    public static void MapAppointments(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/appointments").RequireAuthorization();
        var staff = new[] { Roles.Admin, Roles.Recepcao };

        g.MapGet("/slots", () => ScheduleRules.Slots().Select(t => t.ToString("HH:mm")));

        g.MapGet("/", async (DateTime from, DateTime to, int? professionalId, ClaimsPrincipal user, AppDbContext db) =>
        {
            var filter = AccessRules.ResolveProfessionalFilter(user.UserId(), user.Role(), professionalId);
            if (!filter.Ok) return filter.Error!.ToProblem();
            var q = db.Appointments.Where(a => a.Start < to && a.End > from);
            if (filter.Value is int pid) q = q.Where(a => a.ProfessionalId == pid);
            return Results.Ok(await q.OrderBy(a => a.Start).ToView().ToListAsync());
        });

        g.MapGet("/upcoming", async (int? patientId, int? professionalId, int? take, ClaimsPrincipal user, AppDbContext db) =>
        {
            var filter = AccessRules.ResolveProfessionalFilter(user.UserId(), user.Role(), professionalId);
            if (!filter.Ok) return filter.Error!.ToProblem();
            var now = DateTime.Now;
            var q = db.Appointments.Where(a => a.End >= now && Open.Contains(a.Status));
            if (filter.Value is int pid) q = q.Where(a => a.ProfessionalId == pid);
            if (patientId is int pat) q = q.Where(a => a.PatientId == pat);
            return Results.Ok(await q.OrderBy(a => a.Start).Take(Math.Clamp(take ?? 50, 1, 200)).ToView().ToListAsync());
        });

        g.MapGet("/{id:int}", async (int id, ClaimsPrincipal user, AppDbContext db) =>
        {
            var a = await db.Appointments.Where(x => x.Id == id).ToView().FirstOrDefaultAsync();
            if (a is null) return Results.NotFound();
            if (user.Role() == Roles.Profissional && a.ProfessionalId != user.UserId()) return Results.Forbid();
            return Results.Ok(a);
        });

        g.MapPost("/", async (CreateAppointmentDto dto, AppointmentService svc, AppDbContext db) =>
        {
            var r = await svc.CreateAsync(dto);
            if (!r.Ok) return r.Error!.ToProblem();
            var view = await db.Appointments.Where(x => x.Id == r.Value!.Id).ToView().FirstAsync();
            return Results.Created($"/api/appointments/{view.Id}", view);
        }).RequireAuthorization(p => p.RequireRole(staff));

        g.MapPut("/{id:int}", async (int id, CreateAppointmentDto dto, AppointmentService svc, AppDbContext db) =>
        {
            var r = await svc.UpdateAsync(id, dto);
            if (!r.Ok) return r.Error!.ToProblem();
            return Results.Ok(await db.Appointments.Where(x => x.Id == id).ToView().FirstAsync());
        }).RequireAuthorization(p => p.RequireRole(staff));

        g.MapPost("/{id:int}/status", async (int id, StatusDto dto, ClaimsPrincipal user, AppointmentService svc, AppDbContext db) =>
        {
            var appt = await db.Appointments.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id);
            if (appt is null) return Results.NotFound();
            if (!AccessRules.CanTouch(user.UserId(), user.Role(), appt)) return Results.Forbid();
            var r = await svc.SetStatusAsync(id, dto.Status);
            if (!r.Ok) return r.Error!.ToProblem();
            return Results.Ok(await db.Appointments.Where(x => x.Id == id).ToView().FirstAsync());
        });

        g.MapPost("/{id:int}/complete", async (int id, CompleteDto dto, ClaimsPrincipal user, CompletionService svc, AppDbContext db) =>
        {
            var appt = await db.Appointments.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id);
            if (appt is null) return Results.NotFound();
            if (!AccessRules.CanTouch(user.UserId(), user.Role(), appt)) return Results.Forbid();
            var r = await svc.CompleteAsync(id, dto.Supplies ?? [], dto.FollowUp);
            if (!r.Ok) return r.Error!.ToProblem();
            return Results.Ok(await db.Appointments.Where(x => x.Id == id).ToView().FirstAsync());
        });

        g.MapDelete("/{id:int}", async (int id, AppDbContext db) =>
        {
            var appt = await db.Appointments.FindAsync(id);
            if (appt is null) return Results.NotFound();
            if (appt.Status == AppointmentStatus.Completed)
                return Results.Conflict(new { code = "Locked", message = "Consulta concluída não pode ser excluída." });
            db.Appointments.Remove(appt);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(p => p.RequireRole(staff));
    }
}
