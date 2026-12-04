using Podologia.Api.Common;
using Podologia.Api.Features.Anamnesis;

namespace Podologia.Tests;

public class AnamnesisServiceTests
{
    public static FootExam Foot(Sensitivity s = Sensitivity.NotAssessed) =>
        new([], [], [], Arch.NotAssessed, Gait.NotAssessed, s, null, FootTemperature.NotAssessed, false, null);

    public static AnamnesisContent Sample(
        string? complaint = null,
        DiabetesType diabetes = DiabetesType.None,
        bool? insulin = null,
        YesNoUnknown glycemia = YesNoUnknown.Unknown,
        bool allergies = false, string? allergiesDetail = null,
        bool infectious = false, string? infectiousDetail = null,
        bool anticoagulant = false, bool pacemaker = false, bool pregnant = false,
        Sensitivity right = Sensitivity.NotAssessed, Sensitivity left = Sensitivity.NotAssessed) =>
        new(complaint,
            new GeneralHealth(diabetes, insulin, glycemia, false, false, false, pacemaker, pregnant, anticoagulant,
                infectious, infectiousDetail, allergies, allergiesDetail, null, null, null),
            new Habits(null, null, null, null, null, false, null),
            Foot(right), Foot(left), null);

    private static SaveAnamnesisDto Dto(AnamnesisContent c) => new(c, true);

    [Fact]
    public async Task CreateVersion_FirstAndSecond_NumbersSequentially()
    {
        var svc = new AnamnesisService(TestDb.Seeded());
        var v1 = await svc.CreateVersionAsync(1, 1, Dto(Sample()));
        var v2 = await svc.CreateVersionAsync(1, 1, Dto(Sample()));
        Assert.Equal(1, v1.Value!.Version);
        Assert.Equal(2, v2.Value!.Version);
        Assert.Equal(2, (await svc.GetLatestAsync(1)).Value!.Version);
        var list = (await svc.ListVersionsAsync(1)).Value!;
        Assert.Equal([2, 1], list.Select(v => v.Version));
        Assert.All(list, v => Assert.Equal("Ana", v.ProfessionalName));
    }

    [Fact]
    public async Task CreateVersion_UnknownPatient_ReturnsNotFound()
    {
        var r = await new AnamnesisService(TestDb.Seeded()).CreateVersionAsync(999, 1, Dto(Sample()));
        Assert.Equal(ErrorKind.NotFound, r.Error?.Kind);
        Assert.Equal("PatientNotFound", r.Error?.Code);
    }

    [Fact]
    public async Task GetLatest_NoAnamnesis_ReturnsNoAnamnesis()
    {
        var r = await new AnamnesisService(TestDb.Seeded()).GetLatestAsync(1);
        Assert.Equal("NoAnamnesis", r.Error?.Code);
    }

    [Fact]
    public async Task GetVersion_Old_ReturnsThatVersion()
    {
        var svc = new AnamnesisService(TestDb.Seeded());
        await svc.CreateVersionAsync(1, 1, Dto(Sample(complaint: "a")));
        await svc.CreateVersionAsync(1, 1, Dto(Sample(complaint: "b")));
        Assert.Equal("a", (await svc.GetVersionAsync(1, 1)).Value!.Content.ChiefComplaint);
        Assert.Equal("VersionNotFound", (await svc.GetVersionAsync(1, 9)).Error?.Code);
    }

    [Fact]
    public async Task Normalize_DiabetesNone_ClearsDependentFields()
    {
        var svc = new AnamnesisService(TestDb.Seeded());
        var saved = await svc.CreateVersionAsync(1, 1, Dto(Sample(
            diabetes: DiabetesType.None, insulin: true, glycemia: YesNoUnknown.Yes,
            allergies: false, allergiesDetail: "x", infectious: false, infectiousDetail: "y")));
        var h = (await svc.GetLatestAsync(1)).Value!.Content.Health;
        Assert.True(saved.Ok);
        Assert.Null(h.UsesInsulin);
        Assert.Equal(YesNoUnknown.Unknown, h.GlycemiaControlled);
        Assert.Null(h.AllergiesDetail);
        Assert.Null(h.InfectiousDiseaseDetail);
    }

    [Fact]
    public void BuildAlerts_AllFlags_InDocumentedOrder()
    {
        var c = Sample(diabetes: DiabetesType.Type2, insulin: true, allergies: true, allergiesDetail: "látex",
            anticoagulant: true, pacemaker: true, pregnant: true, right: Sensitivity.Reduced, left: Sensitivity.Absent);
        Assert.Equal(
            ["Diabetes tipo 2 · insulina", "Alergia: látex", "Anticoagulante", "Marcapasso", "Gestante", "Sensibilidade ausente"],
            AnamnesisService.BuildAlerts(c).Select(a => a.Label));
    }

    [Fact]
    public void BuildAlerts_ReducedOnly_AndAllergyWithoutDetail()
    {
        var c = Sample(diabetes: DiabetesType.Type1, allergies: true, right: Sensitivity.Reduced);
        Assert.Equal(["Diabetes tipo 1", "Alergia", "Sensibilidade diminuída"], AnamnesisService.BuildAlerts(c).Select(a => a.Label));
    }

    [Fact]
    public async Task GetAlerts_NoAnamnesis_ReturnsEmpty()
    {
        var r = await new AnamnesisService(TestDb.Seeded()).GetAlertsAsync(1);
        Assert.True(r.Ok);
        Assert.Empty(r.Value!);
    }

    [Fact]
    public async Task GetAlerts_UsesLatestVersion()
    {
        var svc = new AnamnesisService(TestDb.Seeded());
        await svc.CreateVersionAsync(1, 1, Dto(Sample(diabetes: DiabetesType.Type1)));
        Assert.Single((await svc.GetAlertsAsync(1)).Value!);
        await svc.CreateVersionAsync(1, 1, Dto(Sample()));
        Assert.Empty((await svc.GetAlertsAsync(1)).Value!);
    }

    [Fact]
    public async Task GetAlerts_UnknownPatient_ReturnsNotFound()
    {
        var r = await new AnamnesisService(TestDb.Seeded()).GetAlertsAsync(999);
        Assert.Equal(ErrorKind.NotFound, r.Error?.Kind);
    }
}

public class AnamnesisAccessTests
{
    [Theory]
    [InlineData(Podologia.Api.Domain.Roles.Admin, true)]
    [InlineData(Podologia.Api.Domain.Roles.Profissional, true)]
    [InlineData(Podologia.Api.Domain.Roles.Recepcao, false)]
    public void AnamnesisAccess_ContentRoles(string role, bool expected) =>
        Assert.Equal(expected, AnamnesisAccess.CanAccessContent(role));
}
