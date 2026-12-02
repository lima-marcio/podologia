# Clínica de Podologia — Controle de Pacientes

Backend **.NET 10** (minimal API + EF Core + PostgreSQL + JWT) e frontend **React 19** (Vite + TypeScript + Tailwind).

## Funcionalidades
- Login com perfis: **Admin**, **Recepção**, **Profissional**.
- Pacientes: cadastro, observações clínicas, histórico de tratamentos, acompanhamentos e próximas consultas.
- Agenda por profissional: horários de 30 em 30 minutos, das 06:00 às 21:00; dias de atendimento por profissional;
  bloqueio de horários sobrepostos; visão do dia (todos os profissionais) e da semana (um profissional).
- Tratamentos (serviços) com valor e duração.
- Insumos com valor unitário e estoque (entrada/compra, ajuste, movimentos, alerta de estoque mínimo).
- Conclusão da consulta: registra insumos usados, baixa o estoque e lança a receita no caixa automaticamente.
- Fluxo de caixa: entradas e saídas por período, saldo anterior e final.

### Permissões
| Ação | Admin | Recepção | Profissional |
|---|---|---|---|
| Usuários | ✔ | | |
| Pacientes, tratamentos, insumos (cadastro) | ✔ | ✔ | consulta |
| Agendar / remarcar | ✔ | ✔ | |
| Ver agenda | todas | todas | só a própria |
| Status / concluir consulta | ✔ | ✔ | só as próprias |
| Acompanhamentos (registrar) | ✔ | | ✔ |
| Fluxo de caixa | ✔ | ✔ | |

## Rodar
Banco e API no Docker; frontend direto no Windows pelo Vite.
```powershell
Copy-Item .env.example .env   # ajuste senhas e JWT_KEY
docker compose up -d --build  # Postgres + API (API em http://localhost:5080)
cd frontend; npm install; npm run dev
```
Acesse http://localhost:8100 (ou http://podologia.localhost:8100) e entre com `ADMIN_EMAIL` / `ADMIN_PASSWORD` do `.env`.
O Vite encaminha `/api` para a API em `localhost:5080`. O terminal do `npm run dev` precisa ficar aberto.
Depois cadastre os profissionais em **Usuários** (perfil Profissional, com os dias de atendimento).

As migrations rodam automaticamente na subida da API. Os dados ficam no volume `podologia_pgdata`.

## API fora do Docker (depuração)
```powershell
docker compose up -d db                                    # só o Postgres (pare o container da API se estiver rodando)
dotnet run --project backend/src/Podologia.Api --urls http://localhost:5080
cd frontend; npm run dev                                   # http://localhost:8100 (proxy /api -> 5080)
```
Em desenvolvimento a API usa `appsettings.Development.json` (admin `admin@clinica.com` / `Admin@123`).
A senha do Postgres em `appsettings.json` é `podologia`; se o `.env` usar outra, ajuste a connection string.

Testes: `dotnet test backend/Podologia.slnx`

Nova migration: `dotnet ef migrations add <Nome> --project backend/src/Podologia.Api -o Data/Migrations`
