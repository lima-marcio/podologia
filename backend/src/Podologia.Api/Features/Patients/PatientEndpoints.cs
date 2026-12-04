using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Podologia.Api.Auth;
using Podologia.Api.Data;
using Podologia.Api.Domain;
using Podologia.Api.Features.Appointments;

namespace Podologia.Api.Features.Patients;

public record SavePatientDto(string Name, string? Cpf, string? Phone, string? Email, DateOnly? BirthDate, string? Address, string? ClinicalNotes);
public record SaveFollowUpDto(int PatientId, int? AppointmentId, string Description, DateTime? Date);

public static class PatientEndpoints
{
    public static void MapPatients(this IEndpointRouteBuilder app)
    {
        var staff = new[] { Roles.Admin, Roles.Recepcao };
        var g = app.MapGroup("/api/patients").RequireAuthorization();

        g.MapGet("/", async (string? search, AppDbContext db) =>
        {
            var q = db.Patients.AsQueryable();
            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = $"%{search.Trim()}%";
                q = q.Where(p => EF.Functions.ILike(p.Name, s) || EF.Functions.ILike(p.Cpf ?? "", s) || EF.Functions.ILike(p.Phone ?? "", s));
            }
            return await q.OrderBy(p => p.Name).Take(500).ToListAsync();
        });

        g.MapGet("/{id:int}", async (int id, AppDbContext db) => await db.Patients.FindAsync(id) is { } p ? Results.Ok(p) : Results.NotFound());

        g.MapGet("/{id:int}/history", async (int id, ClaimsPrincipal user, AppDbContext db) =>
        {
            if (!await db.Patients.AnyAsync(p => p.Id == id)) return Results.NotFound();
            var appts = db.Appointments.Where(a => a.PatientId == id);
            if (user.Role() == Roles.Profissional) appts = appts.Where(a => a.ProfessionalId == user.UserId());
            var appointments = await appts.OrderByDescending(a => a.Start).ToView().ToListAsync();
            var fus = db.FollowUps.Where(f => f.PatientId == id);
            if (user.Role() == Roles.Profissional) fus = fus.Where(f => f.ProfessionalId == user.UserId());
            var followUps = await fus.OrderByDescending(f => f.Date)
                .Select(f => new { f.Id, f.Date, f.Description, f.AppointmentId, f.ProfessionalId, ProfessionalName = f.Professional!.Name })
                .ToListAsync();
            return Results.Ok(new { appointments, followUps });
        });

        g.MapPost("/", async (SavePatientDto dto, AppDbContext db) =>
        {
            if (string.IsNullOrWhiteSpace(dto.Name)) return Results.BadRequest(new { message = "Informe o nome do paciente." });
            var p = new Patient();
            Apply(p, dto);
            db.Patients.Add(p);
            await db.SaveChangesAsync();
            return Results.Created($"/api/patients/{p.Id}", p);
        }).RequireAuthorization(p => p.RequireRole(staff));

        g.MapPut("/{id:int}", async (int id, SavePatientDto dto, AppDbContext db) =>
        {
            var p = await db.Patients.FindAsync(id);
            if (p is null) return Results.NotFound();
            if (string.IsNullOrWhiteSpace(dto.Name)) return Results.BadRequest(new { message = "Informe o nome do paciente." });
            Apply(p, dto);
            await db.SaveChangesAsync();
            return Results.Ok(p);
        }).RequireAuthorization(p => p.RequireRole(staff));

        g.MapDelete("/{id:int}", async (int id, AppDbContext db) =>
        {
            var p = await db.Patients.FindAsync(id);
            if (p is null) return Results.NotFound();
            if (await db.Appointments.AnyAsync(a => a.PatientId == id) || await db.FollowUps.AnyAsync(f => f.PatientId == id)
                || await db.Anamneses.AnyAsync(a => a.PatientId == id))
                return Results.Conflict(new { message = "Paciente possui consultas, acompanhamentos ou ficha de anamnese e não pode ser excluído." });
            db.Patients.Remove(p);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(p => p.RequireRole(Roles.Admin));

        // Acompanhamentos
        var f = app.MapGroup("/api/followups").RequireAuthorization();
        var writers = new[] { Roles.Admin, Roles.Profissional };

        f.MapPost("/", async (SaveFollowUpDto dto, ClaimsPrincipal user, AppDbContext db) =>
        {
            if (string.IsNullOrWhiteSpace(dto.Description)) return Results.BadRequest(new { message = "Descreva o acompanhamento." });
            if (!await db.Patients.AnyAsync(p => p.Id == dto.PatientId)) return Results.BadRequest(new { message = "Paciente não encontrado." });
            var professionalId = user.UserId();
            if (dto.AppointmentId is int aid)
            {
                var appt = await db.Appointments.FindAsync(aid);
                if (appt is null || appt.PatientId != dto.PatientId) return Results.BadRequest(new { message = "Consulta inválida." });
                if (!AccessRules.CanTouch(user.UserId(), user.Role(), appt)) return Results.Forbid();
                professionalId = appt.ProfessionalId;
            }
            var fu = new FollowUp { PatientId = dto.PatientId, AppointmentId = dto.AppointmentId, ProfessionalId = professionalId,
                Date = dto.Date ?? DateTime.Now, Description = dto.Description.Trim() };
            db.FollowUps.Add(fu);
            await db.SaveChangesAsync();
            return Results.Created($"/api/followups/{fu.Id}", new { fu.Id });
        }).RequireAuthorization(p => p.RequireRole(writers));

        f.MapPut("/{id:int}", async (int id, SaveFollowUpDto dto, ClaimsPrincipal user, AppDbContext db) =>
        {
            var fu = await db.FollowUps.FindAsync(id);
            if (fu is null) return Results.NotFound();
            if (user.Role() != Roles.Admin && fu.ProfessionalId != user.UserId()) return Results.Forbid();
            if (string.IsNullOrWhiteSpace(dto.Description)) return Results.BadRequest(new { message = "Descreva o acompanhamento." });
            fu.Description = dto.Description.Trim();
            if (dto.Date is DateTime d) fu.Date = d;
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(p => p.RequireRole(writers));

        f.MapDelete("/{id:int}", async (int id, ClaimsPrincipal user, AppDbContext db) =>
        {
            var fu = await db.FollowUps.FindAsync(id);
            if (fu is null) return Results.NotFound();
            if (user.Role() != Roles.Admin && fu.ProfessionalId != user.UserId()) return Results.Forbid();
            db.FollowUps.Remove(fu);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(p => p.RequireRole(writers));
    }

    private static void Apply(Patient p, SavePatientDto dto)
    {
        p.Name = dto.Name.Trim();
        p.Cpf = dto.Cpf?.Trim();
        p.Phone = dto.Phone?.Trim();
        p.Email = dto.Email?.Trim();
        p.BirthDate = dto.BirthDate;
        p.Address = dto.Address?.Trim();
        p.ClinicalNotes = dto.ClinicalNotes?.Trim();
    }
}
