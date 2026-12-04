using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Podologia.Api.Auth;
using Podologia.Api.Data;
using Podologia.Api.Domain;
using Podologia.Api.Features.Anamnesis;
using Podologia.Api.Features.Appointments;
using Podologia.Api.Features.Cash;
using Podologia.Api.Features.Catalog;
using Podologia.Api.Features.Patients;
using Podologia.Api.Features.Users;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(builder.Configuration.GetConnectionString("Default")));

var jwtSection = builder.Configuration.GetSection("Jwt");
builder.Services.Configure<JwtOptions>(jwtSection);
var jwt = jwtSection.Get<JwtOptions>() ?? new JwtOptions();
if (Encoding.UTF8.GetByteCount(jwt.Key) < 32)
    throw new InvalidOperationException("Configure Jwt:Key com pelo menos 32 caracteres.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidIssuer = jwt.Issuer,
        ValidateAudience = true, ValidAudience = jwt.Audience,
        ValidateIssuerSigningKey = true, IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
        ValidateLifetime = true, ClockSkew = TimeSpan.FromMinutes(1),
        NameClaimType = System.Security.Claims.ClaimTypes.Name,
        RoleClaimType = System.Security.Claims.ClaimTypes.Role,
    };
    // Usuário desativado ou com perfil alterado perde o acesso imediatamente, sem esperar o token expirar.
    o.Events = new JwtBearerEvents
    {
        OnTokenValidated = async ctx =>
        {
            var principal = ctx.Principal!;
            var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
            var ok = int.TryParse(principal.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value, out var uid)
                && await db.Users.AnyAsync(u => u.Id == uid && u.Active && u.Role == principal.Role());
            if (!ok) ctx.Fail("Usuário inativo ou alterado.");
        },
    };
});
builder.Services.AddAuthorization();

builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
    o.SerializerOptions.Converters.Add(new LocalDateTimeConverter());
});

builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:5173"])
    .AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<AppointmentService>();
builder.Services.AddScoped<CompletionService>();
builder.Services.AddScoped<AnamnesisService>();

var app = builder.Build();

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    for (var attempt = 1; ; attempt++)
    {
        try { await db.Database.MigrateAsync(); break; }
        catch (Exception ex) when (attempt < 10)
        {
            app.Logger.LogWarning("Banco indisponível ({Message}). Tentativa {Attempt}/10...", ex.Message, attempt);
            await Task.Delay(3000);
        }
    }
    var adminEmail = (app.Configuration["Seed:AdminEmail"] ?? "admin@clinica.com").Trim().ToLowerInvariant();
    if (!await db.Users.AnyAsync(u => u.Role == Roles.Admin))
    {
        var password = app.Configuration["Seed:AdminPassword"];
        if (string.IsNullOrWhiteSpace(password)) throw new InvalidOperationException("Configure Seed:AdminPassword para criar o administrador inicial.");
        db.Users.Add(new User { Name = "Administrador", Email = adminEmail, Role = Roles.Admin, WorkDays = [],
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(password) });
        await db.SaveChangesAsync();
        app.Logger.LogInformation("Usuário administrador inicial criado: {Email}", adminEmail);
    }
}

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok" })).AllowAnonymous();
app.MapUsers();
app.MapPatients();
app.MapAnamnesis();
app.MapCatalog();
app.MapAppointments();
app.MapCash();

app.Run();

/// <summary>Trata datas como horário local da clínica (sem fuso), compatível com "timestamp without time zone".</summary>
public class LocalDateTimeConverter : JsonConverter<DateTime>
{
    public override DateTime Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        var s = reader.GetString() ?? throw new JsonException("Data inválida.");
        if (DateTimeOffset.TryParse(s, System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var dto)
            && (s.EndsWith('Z') || s.Contains('+') || s.LastIndexOf('-') > 9))
            return DateTime.SpecifyKind(dto.ToLocalTime().DateTime, DateTimeKind.Unspecified);
        return DateTime.SpecifyKind(DateTime.Parse(s, System.Globalization.CultureInfo.InvariantCulture), DateTimeKind.Unspecified);
    }

    public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options)
        => writer.WriteStringValue(value.ToString("yyyy-MM-dd'T'HH:mm:ss"));
}

public partial class Program;
