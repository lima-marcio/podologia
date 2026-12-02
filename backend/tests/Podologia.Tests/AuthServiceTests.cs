using Microsoft.Extensions.Options;
using Podologia.Api.Auth;
using Podologia.Api.Domain;

namespace Podologia.Tests;

public class AuthServiceTests
{
    private static AuthService Make(out Podologia.Api.Data.AppDbContext db)
    {
        db = TestDb.Create();
        db.Users.Add(new User { Name = "Admin", Email = "admin@clinica.com", Role = Roles.Admin, PasswordHash = BCrypt.Net.BCrypt.HashPassword("Senha@123") });
        db.Users.Add(new User { Name = "Inativo", Email = "off@clinica.com", Role = Roles.Recepcao, Active = false, PasswordHash = BCrypt.Net.BCrypt.HashPassword("Senha@123") });
        db.SaveChanges();
        var jwt = Options.Create(new JwtOptions { Key = new string('k', 64), Issuer = "podologia", Audience = "podologia", ExpirationHours = 8 });
        return new AuthService(db, new TokenService(jwt));
    }

    [Fact]
    public async Task Login_ReturnsToken_ForValidCredentials()
    {
        var svc = Make(out _);
        var r = await svc.LoginAsync("ADMIN@clinica.com", "Senha@123");
        Assert.NotNull(r);
        Assert.False(string.IsNullOrWhiteSpace(r!.Token));
        Assert.Equal(Roles.Admin, r.User.Role);
    }

    [Fact]
    public async Task Login_ReturnsNull_ForWrongPassword()
    {
        var svc = Make(out _);
        Assert.Null(await svc.LoginAsync("admin@clinica.com", "errada"));
    }

    [Fact]
    public async Task Login_ReturnsNull_ForInactiveUser()
    {
        var svc = Make(out _);
        Assert.Null(await svc.LoginAsync("off@clinica.com", "Senha@123"));
    }
}
