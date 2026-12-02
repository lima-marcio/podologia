using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Podologia.Api.Data;
using Podologia.Api.Domain;

namespace Podologia.Api.Auth;

public class JwtOptions
{
    public string Key { get; set; } = "";
    public string Issuer { get; set; } = "podologia";
    public string Audience { get; set; } = "podologia";
    public int ExpirationHours { get; set; } = 10;
}

public record UserDto(int Id, string Name, string Email, string Role, bool Active, int[] WorkDays)
{
    public static UserDto From(User u) => new(u.Id, u.Name, u.Email, u.Role, u.Active, u.WorkDays);
}

public record LoginResult(string Token, UserDto User);

public class TokenService(IOptions<JwtOptions> options)
{
    private readonly JwtOptions _o = options.Value;

    public string Create(User user)
    {
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Name),
            new Claim(ClaimTypes.Role, user.Role),
        };
        var creds = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_o.Key)), SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(_o.Issuer, _o.Audience, claims,
            expires: DateTime.UtcNow.AddHours(_o.ExpirationHours), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

public class AuthService(AppDbContext db, TokenService tokens)
{
    public async Task<LoginResult?> LoginAsync(string email, string password)
    {
        var normalized = (email ?? "").Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == normalized);
        if (user is null || !user.Active || !BCrypt.Net.BCrypt.Verify(password ?? "", user.PasswordHash))
            return null;
        return new LoginResult(tokens.Create(user), UserDto.From(user));
    }
}

public static class ClaimsExtensions
{
    public static int UserId(this ClaimsPrincipal p) => int.Parse(p.FindFirstValue(ClaimTypes.NameIdentifier)!);
    public static string Role(this ClaimsPrincipal p) => p.FindFirstValue(ClaimTypes.Role)!;
}
