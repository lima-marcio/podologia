using Podologia.Api.Domain;

namespace Podologia.Api.Features.Anamnesis;

public enum DiabetesType { None, Type1, Type2 }
public enum YesNoUnknown { Unknown, Yes, No }
public enum Footwear { Social, Sneakers, HighHeels, Sandals, Boots, Other }
public enum SkinFinding { Hyperkeratosis, Fissures, InterdigitalMycosis, PlantarWart, Hyperhidrosis, Anhidrosis, Bromhidrosis }
public enum NailFinding { Onychocryptosis, Onychomycosis, Onychogryphosis, Onycholysis, PincerNail }
public enum Deformity { HalluxValgus, ClawHammerToes }
public enum Arch { NotAssessed, Normal, Flat, Cavus }
public enum Gait { NotAssessed, Neutral, Pronated, Supinated }
public enum Sensitivity { NotAssessed, Preserved, Reduced, Absent }
public enum FootTemperature { NotAssessed, Normal, Cold, Warm }

public record GeneralHealth(
    DiabetesType Diabetes, bool? UsesInsulin, YesNoUnknown GlycemiaControlled,
    bool Hypertension, bool CirculatoryProblems, bool HeartDisease, bool Pacemaker, bool Pregnant,
    bool Anticoagulant, bool InfectiousDisease, string? InfectiousDiseaseDetail,
    bool Allergies, string? AllergiesDetail, string? Medications, string? Surgeries, string? OtherDiseases);

public record Habits(
    string? Occupation, Footwear? Footwear, string? ShoeSize, string? Socks,
    string? PhysicalActivity, bool Smoker, string? NailCutting);

public record FootExam(
    SkinFinding[] Skin, NailFinding[] Nails, Deformity[] Deformities, Arch Arch, Gait Gait,
    Sensitivity Sensitivity, bool? PulsesPalpable, FootTemperature Temperature, bool Edema, string? Notes);

public record AnamnesisContent(
    string? ChiefComplaint, GeneralHealth Health, Habits Habits,
    FootExam RightFoot, FootExam LeftFoot, string? Conduct);

/// <summary>Uma versão da ficha de anamnese. Só inserção: revisar = gravar nova versão.</summary>
public class AnamnesisRecord
{
    public int Id { get; set; }
    public int PatientId { get; set; }
    public Patient? Patient { get; set; }
    public int Version { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.Now;
    public int ProfessionalId { get; set; }
    public User? Professional { get; set; }
    public bool PatientConfirmed { get; set; }
    public AnamnesisContent Content { get; set; } = null!;
}

public record SaveAnamnesisDto(AnamnesisContent Content, bool PatientConfirmed);

public record AnamnesisView(
    int Id, int PatientId, int Version, DateTime CreatedAt, int ProfessionalId,
    string ProfessionalName, bool PatientConfirmed, AnamnesisContent Content);

public record AnamnesisVersionSummary(int Version, DateTime CreatedAt, string ProfessionalName);

public record AnamnesisAlert(string Code, string Label);
