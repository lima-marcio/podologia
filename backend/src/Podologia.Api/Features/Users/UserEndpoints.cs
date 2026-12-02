using Microsoft.EntityFrameworkCore;
using Podologia.Api.Auth;
using Podologia.Api.Data;
using Podologia.Api.Domain;

namespace Podologia.Api.Features.Users;

public record LoginDto(string Email, string Password);
public record SaveUserDto(string Name, string Email, string Role, bool Active, int[]? WorkDays, string? Password);

public static class UserEndpoints
{
    public static void MapUsers(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/auth/login", async (LoginDto dto, AuthService auth) =>
        {
            var r = await auth.LoginAsync(dto.Email, dto.Password);
            return r is null ? Results.Json(new { message = "E-mail ou senha inválidos." }, statusCode: 401) : Results.Ok(r);
        }).AllowAnonymous();

        app.MapGet("/api/auth/me", async (System.Security.Claims.ClaimsPrincipal user, AppDbContext db) =>
        {
            var u = await db.Users.FindAsync(user.UserId());
            return u is null || !u.Active ? Results.Unauthorized() : Results.Ok(UserDto.From(u));
        }).RequireAuthorization();

        app.MapGet("/api/professionals", async (AppDbContext db) =>
            await db.Users.Where(u => u.Role == Roles.Profissional && u.Active).OrderBy(u => u.Name)
                .Select(u => new { u.Id, u.Name, u.WorkDays }).ToListAsync()).RequireAuthorization();

        var g = app.MapGroup("/api/users").RequireAuthorization(p => p.RequireRole(Roles.Admin));

        g.MapGet("/", async (AppDbContext db) => (await db.Users.OrderBy(u => u.Name).ToListAsync()).Select(UserDto.From));

        g.MapPost("/", async (SaveUserDto dto, AppDbContext db) =>
        {
            var error = Validate(dto, isNew: true);
            if (error is not null) return Results.BadRequest(new { message = error });
            var email = dto.Email.Trim().ToLowerInvariant();
            if (await db.Users.AnyAsync(u => u.Email == email)) return Results.Conflict(new { message = "E-mail já cadastrado." });
            var u = new User { PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password) };
            Apply(u, dto, email);
            db.Users.Add(u);
            await db.SaveChangesAsync();
            return Results.Created($"/api/users/{u.Id}", UserDto.From(u));
        });

        g.MapPut("/{id:int}", async (int id, SaveUserDto dto, AppDbContext db, System.Security.Claims.ClaimsPrincipal me) =>
        {
            var u = await db.Users.FindAsync(id);
            if (u is null) return Results.NotFound();
            var error = Validate(dto, isNew: false);
            if (error is not null) return Results.BadRequest(new { message = error });
            if (id == me.UserId() && (!dto.Active || dto.Role != Roles.Admin))
                return Results.BadRequest(new { message = "Você não pode desativar ou rebaixar o próprio usuário." });
            var email = dto.Email.Trim().ToLowerInvariant();
            if (await db.Users.AnyAsync(x => x.Email == email && x.Id != id)) return Results.Conflict(new { message = "E-mail já cadastrado." });
            Apply(u, dto, email);
            if (!string.IsNullOrWhiteSpace(dto.Password)) u.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);
            await db.SaveChangesAsync();
            return Results.Ok(UserDto.From(u));
        });
    }

    private static string? Validate(SaveUserDto dto, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(dto.Name)) return "Informe o nome.";
        if (string.IsNullOrWhiteSpace(dto.Email) || !dto.Email.Contains('@')) return "Informe um e-mail válido.";
        if (!Roles.All.Contains(dto.Role)) return "Perfil inválido.";
        if (isNew && (dto.Password?.Length ?? 0) < 6) return "A senha deve ter ao menos 6 caracteres.";
        if (!isNew && !string.IsNullOrEmpty(dto.Password) && dto.Password.Length < 6) return "A senha deve ter ao menos 6 caracteres.";
        if (dto.WorkDays?.Any(d => d is < 0 or > 6) == true) return "Dias de atendimento inválidos.";
        return null;
    }

    private static void Apply(User u, SaveUserDto dto, string email)
    {
        u.Name = dto.Name.Trim();
        u.Email = email;
        u.Role = dto.Role;
        u.Active = dto.Active;
        u.WorkDays = (dto.WorkDays ?? []).Distinct().Order().ToArray();
    }
}
