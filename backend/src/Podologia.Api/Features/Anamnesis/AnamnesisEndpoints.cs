using System.Security.Claims;
using Podologia.Api.Auth;
using Podologia.Api.Common;
using Podologia.Api.Domain;

namespace Podologia.Api.Features.Anamnesis;

public static class AnamnesisAccess
{
    /// <summary>Conteúdo clínico da anamnese: só Admin e Profissional. Recepção vê apenas os alertas.</summary>
    public static readonly string[] ContentRoles = [Roles.Admin, Roles.Profissional];

    public static bool CanAccessContent(string role) => ContentRoles.Contains(role);
}

public static class AnamnesisEndpoints
{
    public static void MapAnamnesis(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/patients/{patientId:int}").RequireAuthorization();
        var content = g.MapGroup("/anamnesis").RequireAuthorization(p => p.RequireRole(AnamnesisAccess.ContentRoles));

        content.MapGet("/", async (int patientId, AnamnesisService svc) =>
            (await svc.GetLatestAsync(patientId)).ToHttp());

        content.MapGet("/versions", async (int patientId, AnamnesisService svc) =>
            (await svc.ListVersionsAsync(patientId)).ToHttp());

        content.MapGet("/versions/{version:int}", async (int patientId, int version, AnamnesisService svc) =>
            (await svc.GetVersionAsync(patientId, version)).ToHttp());

        content.MapPost("/", async (int patientId, SaveAnamnesisDto dto, ClaimsPrincipal user, AnamnesisService svc) =>
            (await svc.CreateVersionAsync(patientId, user.UserId(), dto))
                .ToHttp(v => Results.Created($"/api/patients/{patientId}/anamnesis/versions/{v.Version}", v)));

        g.MapGet("/alerts", async (int patientId, AnamnesisService svc) =>
            (await svc.GetAlertsAsync(patientId)).ToHttp());
    }
}
