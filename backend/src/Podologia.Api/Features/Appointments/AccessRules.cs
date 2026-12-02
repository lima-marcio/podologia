using Podologia.Api.Common;
using Podologia.Api.Domain;

namespace Podologia.Api.Features.Appointments;

public static class AccessRules
{
    /// <summary>Profissional só enxerga a própria agenda; Admin/Recepção podem filtrar qualquer profissional ou ver todos (null).</summary>
    public static Result<int?> ResolveProfessionalFilter(int userId, string role, int? requested)
    {
        if (role != Roles.Profissional) return Result<int?>.Success(requested);
        if (requested is not null && requested != userId)
            return Result<int?>.Fail(ErrorKind.Forbidden, "Forbidden", "Você só pode acessar a sua própria agenda.");
        return Result<int?>.Success(userId);
    }

    public static bool CanTouch(int userId, string role, Appointment appt)
        => role != Roles.Profissional || appt.ProfessionalId == userId;
}
