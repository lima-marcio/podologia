using Podologia.Api.Common;
using Podologia.Api.Domain;
using Podologia.Api.Features.Appointments;

namespace Podologia.Tests;

public class AccessRulesTests
{
    [Fact]
    public void Professional_CannotQueryOtherProfessional_ReturnsForbidden()
    {
        var r = AccessRules.ResolveProfessionalFilter(userId: 1, role: Roles.Profissional, requested: 2);
        Assert.Equal(ErrorKind.Forbidden, r.Error?.Kind);
    }

    [Fact]
    public void Professional_WithoutFilter_IsForcedToOwnId()
    {
        var r = AccessRules.ResolveProfessionalFilter(1, Roles.Profissional, null);
        Assert.Equal(1, r.Value);
    }

    [Theory]
    [InlineData(Roles.Admin)]
    [InlineData(Roles.Recepcao)]
    public void StaffRoles_CanQueryAnyOrAll(string role)
    {
        Assert.Equal(2, AccessRules.ResolveProfessionalFilter(1, role, 2).Value);
        Assert.Null(AccessRules.ResolveProfessionalFilter(1, role, null).Value);
    }

    [Fact]
    public void Professional_CanOnlyTouchOwnAppointment()
    {
        var mine = new Appointment { ProfessionalId = 1 };
        var other = new Appointment { ProfessionalId = 2 };
        Assert.True(AccessRules.CanTouch(1, Roles.Profissional, mine));
        Assert.False(AccessRules.CanTouch(1, Roles.Profissional, other));
        Assert.True(AccessRules.CanTouch(1, Roles.Recepcao, other));
    }
}
