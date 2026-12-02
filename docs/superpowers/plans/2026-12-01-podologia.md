# Podologia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sistema web de controle de pacientes para clínica de podologia com vários profissionais.

**Architecture:** API .NET 10 (minimal API, EF Core, Npgsql, JWT) organizada por feature em um projeto; regras de negócio em serviços testáveis. SPA React 19 (Vite + TS) servida por nginx, que faz proxy de `/api` para a API. `docker-compose` com `db` (postgres:17), `api`, `web`.

**Tech Stack:** .NET 10, EF Core 10 + Npgsql, BCrypt.Net-Next, xUnit + EF InMemory; React 19, Vite, TypeScript, React Router 7; Docker.

**Spec:** `docs/superpowers/specs/2026-12-01-podologia-design.md`

## Global Constraints
- Horários da agenda: slots de **30 min**, primeiro **06:00**, último início **20:30**, fim **21:00**.
- Banco PostgreSQL; deploy via `docker compose up -d --build`.
- Perfis: `Admin`, `Recepcao`, `Profissional`.
- Valores monetários `decimal` → `numeric(12,2)`; datas como hora local (`timestamp without time zone`).
- Código, nomes e commits em inglês; textos de UI em português.
- Sem commits sem pedido do usuário (pasta não é repositório git): passos de commit omitidos.

## Review Focus
1. Consulta que ultrapassa 21:00 (ex.: início 20:30 com serviço de 60 min) → rejeitada com 400.
2. Agendar em dia da semana em que o profissional não atende → rejeitado com 400.
3. Concluir consulta já concluída → 409, sem lançar caixa/baixar estoque de novo.
4. Concluir com estoque insuficiente → 409 com mensagem do insumo; nada é gravado.
5. Profissional tentando ver/alterar agenda de outro profissional → 403.

---

### Task 1: Backend scaffold, domain model, DB, auth

**Files:**
- Create: `backend/Podologia.sln`, `backend/src/Podologia.Api/*` (Program.cs, Data/AppDbContext.cs, Domain/*.cs, Auth/*.cs, appsettings.json), `backend/tests/Podologia.Tests/*`

**Interfaces — Produces:**
- Entities: `User(Id, Name, Email, PasswordHash, Role, Active, WorkDays:int[] /*0=Dom..6=Sáb*/)`, `Patient(Id, Name, Cpf, Phone, Email, BirthDate?, Address, ClinicalNotes, CreatedAt)`, `Service(Id, Name, Description, Price, DurationMinutes, Active)`, `Supply(Id, Name, Unit, UnitCost, StockQuantity, MinimumStock, Active)`, `Appointment(Id, PatientId, ProfessionalId, ServiceId, Start, End, Status, Price, Notes)`, `AppointmentSupply(Id, AppointmentId, SupplyId, Quantity, UnitCost)`, `FollowUp(Id, PatientId, AppointmentId?, ProfessionalId, Date, Description)`, `CashEntry(Id, Date, Type{Income,Expense}, Category, Description, Amount, AppointmentId?)`, `StockMovement(Id, SupplyId, Date, Quantity /*+entrada -saída*/, Reason, AppointmentId?)`.
- `AppointmentStatus { Scheduled, Confirmed, Completed, Canceled, NoShow }`.
- `POST /api/auth/login {email,password} -> {token, user{id,name,email,role}}`; JWT claims `sub`, `role`.
- Startup: `db.Database.Migrate()` + seed admin from config `Seed:AdminEmail`/`Seed:AdminPassword`.

- [ ] Step 1: `dotnet new` web + xunit; add packages; model + DbContext + initial migration.
- [ ] Step 2: Test `Login_ReturnsToken_ForValidCredentials` / `Login_Returns401_ForWrongPassword` (WebApplicationFactory not needed — test `AuthService.Login`).
- [ ] Step 3: Implement `AuthService.Login(string email, string password) -> LoginResult?`; run tests → PASS.

### Task 2: Agenda rules (slots, conflicts, work days)

**Files:** `Features/Appointments/AppointmentService.cs`, `ScheduleRules.cs`; tests `AppointmentServiceTests.cs`

**Interfaces — Produces:**
- `ScheduleRules.Slots(DateOnly day) -> IReadOnlyList<TimeOnly>` (30 itens, 06:00..20:30).
- `AppointmentService.CreateAsync(CreateAppointmentDto) -> Result<Appointment>`; `UpdateAsync`, `SetStatusAsync`.
- Erros: `OutsideHours`, `NotWorkDay`, `Conflict`, `InvalidSlot` (início não múltiplo de 30 min).

- [ ] Tests: `Slots_Has30Items_From0600To2030`; `Create_Rejects_WhenEndsAfter2100`; `Create_Rejects_OnNonWorkDay`; `Create_Rejects_OverlapSameProfessional`; `Create_Allows_OverlapDifferentProfessional`; `Create_Allows_OverlapWithCanceled`; `Create_Rejects_StartNotOnSlot`.
- [ ] Implement; price copied from service at creation; End = Start + service.DurationMinutes.

### Task 3: Completion (cash + stock)

**Files:** `Features/Appointments/CompletionService.cs`; tests `CompletionServiceTests.cs`

**Interfaces — Produces:** `CompletionService.CompleteAsync(int appointmentId, IList<(int supplyId, decimal qty)> supplies) -> Result` — in one transaction: grava `AppointmentSupply` (UnitCost atual), `StockMovement` negativo, `CashEntry` Income (Category "Atendimento", Amount = appointment.Price), status Completed.

- [ ] Tests: `Complete_CreatesIncome_AndDecrementsStock`; `Complete_Twice_ReturnsConflict_NoDuplicates`; `Complete_InsufficientStock_ReturnsConflict_NothingSaved`.
- [ ] Implement.

### Task 4: CRUD endpoints + authorization

**Files:** `Features/{Users,Patients,Services,Supplies,Appointments,FollowUps,Cash,Dashboard}/*Endpoints.cs`

Endpoints (prefixo `/api`):
- `users` (Admin): CRUD, reset senha.  `professionals` (todos autenticados): lista ativa com WorkDays.
- `patients` (Admin, Recepcao; Profissional só GET): CRUD + `GET patients/{id}/history` (consultas + acompanhamentos).
- `services`, `supplies` (escrita Admin/Recepcao): CRUD; `POST supplies/{id}/purchase {quantity, unitCost, registerExpense}` → StockMovement + atualiza UnitCost + CashEntry Expense opcional.
- `appointments?from&to&professionalId` (Profissional forçado ao próprio Id), POST/PUT, `POST {id}/status`, `POST {id}/complete`, `GET appointments/upcoming?patientId`.
- `followups?patientId` CRUD (Profissional cria).
- `cash?from&to` → `{entries, totalIncome, totalExpense, balance}`; POST/DELETE (Admin/Recepcao; não apaga lançamento vinculado a consulta).
- `dashboard` → consultas de hoje, próximas, insumos abaixo do mínimo, saldo do mês.
- [ ] Test `Professional_CannotQueryOtherProfessional_Returns403` (via service guard `AppointmentQuery.Resolve(userId, role, requestedProfessionalId)`).

### Task 5: Frontend

**Files:** `frontend/` (Vite React TS). `src/api/client.ts` (fetch + token), `src/auth/AuthContext.tsx`, `src/components/Layout.tsx`, páginas: `Login`, `Dashboard`, `Patients` (+`PatientDetail` com histórico, acompanhamentos, próximas consultas), `Agenda` (seletor de profissional, visão dia/semana, grade 06:00–21:00 de 30 min, dias não atendidos bloqueados, modal de agendar/concluir com insumos), `Services`, `Supplies` (com compra/entrada de estoque e alerta de mínimo), `Cash`, `Users`.
- [ ] `npm run build` sem erros de tipo.

### Task 6: Docker

**Files:** `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml`, `.env.example`, `README.md`
- [ ] `docker compose up -d --build`; `POST /api/auth/login` via `http://localhost:8080/api` retorna token; UI carrega em `http://localhost:8080`.
