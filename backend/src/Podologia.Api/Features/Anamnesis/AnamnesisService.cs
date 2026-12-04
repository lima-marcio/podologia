using Microsoft.EntityFrameworkCore;
using Podologia.Api.Common;
using Podologia.Api.Data;

namespace Podologia.Api.Features.Anamnesis;

public class AnamnesisService(AppDbContext db)
{
    private static Error PatientNotFound => new(ErrorKind.NotFound, "PatientNotFound", "Paciente não encontrado.");

    public async Task<Result<AnamnesisView>> CreateVersionAsync(int patientId, int professionalId, SaveAnamnesisDto dto)
    {
        var c = dto.Content;
        if (c?.Health is null || c.Habits is null || c.RightFoot is null || c.LeftFoot is null) return Result<AnamnesisView>.Fail(ErrorKind.Validation, "InvalidContent", "Ficha não informada.");
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.LockPatientAnamnesisAsync(patientId);
        if (!await db.Patients.AnyAsync(p => p.Id == patientId)) return PatientNotFound;

        var last = await db.Anamneses.Where(a => a.PatientId == patientId).MaxAsync(a => (int?)a.Version) ?? 0;
        var record = new AnamnesisRecord
        {
            PatientId = patientId,
            Version = last + 1,
            ProfessionalId = professionalId,
            PatientConfirmed = dto.PatientConfirmed,
            Content = Normalize(dto.Content),
        };
        db.Anamneses.Add(record);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return await GetVersionAsync(patientId, record.Version);
    }

    public async Task<Result<AnamnesisView>> GetLatestAsync(int patientId)
    {
        if (!await db.Patients.AnyAsync(p => p.Id == patientId)) return PatientNotFound;
        var v = await Views(db.Anamneses.Where(a => a.PatientId == patientId).OrderByDescending(a => a.Version)).FirstOrDefaultAsync();
        return v is null ? new Error(ErrorKind.NotFound, "NoAnamnesis", "Paciente ainda não tem ficha de anamnese.") : Result<AnamnesisView>.Success(v);
    }

    public async Task<Result<AnamnesisView>> GetVersionAsync(int patientId, int version)
    {
        if (!await db.Patients.AnyAsync(p => p.Id == patientId)) return PatientNotFound;
        var v = await Views(db.Anamneses.Where(a => a.PatientId == patientId && a.Version == version)).FirstOrDefaultAsync();
        return v is null ? new Error(ErrorKind.NotFound, "VersionNotFound", "Versão não encontrada.") : Result<AnamnesisView>.Success(v);
    }

    public async Task<Result<List<AnamnesisVersionSummary>>> ListVersionsAsync(int patientId)
    {
        if (!await db.Patients.AnyAsync(p => p.Id == patientId)) return PatientNotFound;
        return Result<List<AnamnesisVersionSummary>>.Success(await db.Anamneses.Where(a => a.PatientId == patientId)
            .OrderByDescending(a => a.Version)
            .Select(a => new AnamnesisVersionSummary(a.Version, a.CreatedAt, a.Professional!.Name))
            .ToListAsync());
    }

    public async Task<Result<List<AnamnesisAlert>>> GetAlertsAsync(int patientId)
    {
        var latest = await GetLatestAsync(patientId);
        if (latest.Ok) return Result<List<AnamnesisAlert>>.Success(BuildAlerts(latest.Value!.Content));
        return latest.Error!.Code == "NoAnamnesis" ? Result<List<AnamnesisAlert>>.Success([]) : latest.Error;
    }

    /// <summary>Projeção para a view. Filtros e ordenação vêm antes (o Postgres não traduz filtro sobre o record projetado).</summary>
    private static IQueryable<AnamnesisView> Views(IQueryable<AnamnesisRecord> q) => q
        .Select(a => new AnamnesisView(a.Id, a.PatientId, a.Version, a.CreatedAt, a.ProfessionalId,
            a.Professional!.Name, a.PatientConfirmed, a.Content));

    public static List<AnamnesisAlert> BuildAlerts(AnamnesisContent c)
    {
        var h = c.Health;
        var alerts = new List<AnamnesisAlert>();
        if (h.Diabetes != DiabetesType.None)
        {
            var label = h.Diabetes == DiabetesType.Type1 ? "Diabetes tipo 1" : "Diabetes tipo 2";
            alerts.Add(new("diabetes", h.UsesInsulin == true ? $"{label} · insulina" : label));
        }
        if (h.Allergies)
            alerts.Add(new("allergy", string.IsNullOrWhiteSpace(h.AllergiesDetail) ? "Alergia" : $"Alergia: {h.AllergiesDetail.Trim()}"));
        if (h.Anticoagulant) alerts.Add(new("anticoagulant", "Anticoagulante"));
        if (h.Pacemaker) alerts.Add(new("pacemaker", "Marcapasso"));
        if (h.Pregnant) alerts.Add(new("pregnant", "Gestante"));
        Sensitivity[] feet = [c.RightFoot.Sensitivity, c.LeftFoot.Sensitivity];
        if (feet.Contains(Sensitivity.Absent)) alerts.Add(new("sensitivity", "Sensibilidade ausente"));
        else if (feet.Contains(Sensitivity.Reduced)) alerts.Add(new("sensitivity", "Sensibilidade diminuída"));
        return alerts;
    }

    /// <summary>Limpa campos que dependem de uma resposta "não" (ex.: insulina quando não há diabetes).</summary>
    public static AnamnesisContent Normalize(AnamnesisContent c)
    {
        var h = c.Health;
        h = h with
        {
            UsesInsulin = h.Diabetes == DiabetesType.None ? null : h.UsesInsulin,
            GlycemiaControlled = h.Diabetes == DiabetesType.None ? YesNoUnknown.Unknown : h.GlycemiaControlled,
            AllergiesDetail = h.Allergies ? h.AllergiesDetail : null,
            InfectiousDiseaseDetail = h.InfectiousDisease ? h.InfectiousDiseaseDetail : null,
        };
        return c with { Health = h, RightFoot = Clean(c.RightFoot), LeftFoot = Clean(c.LeftFoot) };
    }

    private static FootExam Clean(FootExam f) => f with
    {
        Skin = (f.Skin ?? []).Distinct().ToArray(),
        Nails = (f.Nails ?? []).Distinct().ToArray(),
        Deformities = (f.Deformities ?? []).Distinct().ToArray(),
    };
}
