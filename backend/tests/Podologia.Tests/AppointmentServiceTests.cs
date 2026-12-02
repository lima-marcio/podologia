using Podologia.Api.Common;
using Podologia.Api.Domain;
using Podologia.Api.Features.Appointments;

namespace Podologia.Tests;

public class AppointmentServiceTests
{
    private static DateTime At(int h, int m = 0, DateOnly? day = null) => (day ?? TestDb.Monday).ToDateTime(new TimeOnly(h, m));
    private static CreateAppointmentDto Dto(DateTime start, int prof = 1, int service = 1) => new(1, prof, service, start, null);

    [Fact]
    public void Slots_Has30Items_From0600To2030()
    {
        var slots = ScheduleRules.Slots();
        Assert.Equal(30, slots.Count);
        Assert.Equal(new TimeOnly(6, 0), slots[0]);
        Assert.Equal(new TimeOnly(20, 30), slots[^1]);
    }

    [Fact]
    public async Task Create_Succeeds_AndCopiesPriceAndEnd()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        var r = await svc.CreateAsync(Dto(At(9), service: 2));
        Assert.True(r.Ok);
        Assert.Equal(150m, r.Value!.Price);
        Assert.Equal(At(10), r.Value.End);
    }

    [Fact]
    public async Task Create_Rejects_WhenEndsAfter2100()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        var r = await svc.CreateAsync(Dto(At(20, 30), service: 2));
        Assert.Equal("OutsideHours", r.Error?.Code);
    }

    [Fact]
    public async Task Create_Allows_LastSlot2030_With30Min()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        Assert.True((await svc.CreateAsync(Dto(At(20, 30)))).Ok);
    }

    [Fact]
    public async Task Create_Rejects_Before0600()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        Assert.Equal("OutsideHours", (await svc.CreateAsync(Dto(At(5, 30)))).Error?.Code);
    }

    [Fact]
    public async Task Create_Rejects_OnNonWorkDay()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        var sunday = TestDb.Monday.AddDays(-1);
        Assert.Equal("NotWorkDay", (await svc.CreateAsync(Dto(At(9, 0, sunday)))).Error?.Code);
    }

    [Fact]
    public async Task Create_Rejects_StartNotOnSlot()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        Assert.Equal("InvalidSlot", (await svc.CreateAsync(Dto(At(9, 15)))).Error?.Code);
    }

    [Fact]
    public async Task Create_Rejects_OverlapSameProfessional()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        Assert.True((await svc.CreateAsync(Dto(At(9), service: 2))).Ok); // 09:00-10:00
        var r = await svc.CreateAsync(Dto(At(9, 30)));
        Assert.Equal(ErrorKind.Conflict, r.Error?.Kind);
    }

    [Fact]
    public async Task Create_Allows_AdjacentSlot()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        Assert.True((await svc.CreateAsync(Dto(At(9)))).Ok);
        Assert.True((await svc.CreateAsync(Dto(At(9, 30)))).Ok);
    }

    [Fact]
    public async Task Create_Allows_OverlapDifferentProfessional()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        Assert.True((await svc.CreateAsync(Dto(At(9), prof: 1))).Ok);
        Assert.True((await svc.CreateAsync(Dto(At(9), prof: 2))).Ok);
    }

    [Fact]
    public async Task Create_Allows_OverlapWithCanceled()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        var first = await svc.CreateAsync(Dto(At(9)));
        Assert.True((await svc.SetStatusAsync(first.Value!.Id, AppointmentStatus.Canceled)).Ok);
        Assert.True((await svc.CreateAsync(Dto(At(9)))).Ok);
    }

    [Fact]
    public async Task Update_DoesNotConflictWithItself()
    {
        var svc = new AppointmentService(TestDb.Seeded());
        var a = await svc.CreateAsync(Dto(At(9), service: 2));
        var r = await svc.UpdateAsync(a.Value!.Id, Dto(At(9, 30), service: 2));
        Assert.True(r.Ok);
    }

    [Fact]
    public async Task SetStatus_CannotChangeCompleted()
    {
        var db = TestDb.Seeded();
        var svc = new AppointmentService(db);
        var a = await svc.CreateAsync(Dto(At(9)));
        a.Value!.Status = AppointmentStatus.Completed;
        db.SaveChanges();
        Assert.Equal(ErrorKind.Conflict, (await svc.SetStatusAsync(a.Value.Id, AppointmentStatus.Canceled)).Error?.Kind);
    }
}
