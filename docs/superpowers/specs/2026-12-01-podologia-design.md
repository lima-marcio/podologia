# Sistema de Controle de Pacientes — Clínica de Podologia (Design)

Data: 2026-12-01 · Status: aprovado pelo usuário

## Intenção
Sistema web para uma clínica de podologia com **vários profissionais**, cobrindo pacientes, agenda,
tratamentos, acompanhamentos, insumos (com estoque) e fluxo de caixa.

## Requisitos definidos pelo usuário
- Backend .NET, frontend React 19, banco **PostgreSQL**, deploy com **Docker** (Docker Desktop).
- Tela de login.
- Cadastro de pacientes.
- Agenda de pacientes; calendário com dias de atendimento e horários de **30 em 30 min, 06:00–21:00**.
- Cadastro de tratamentos (serviços) com valor de cada serviço.
- Acompanhamentos.
- Próximas consultas.
- Cadastro de insumos com valor; insumos usados por consulta.
- **Controle de estoque** de insumos (aprovado).
- Controle de fluxo de caixa.
- Vários profissionais.

## Abordagens consideradas
1. **API única .NET 10 (minimal API + EF Core) + SPA React em nginx + docker-compose (db/api/web)** — escolhida: simples, adequada ao escopo.
2. Clean Architecture multi-projeto com controllers — cerimônia excessiva para o escopo.
3. Container único (API servindo o SPA) — acopla build/deploy de front e back.

## Decisões propostas por Claude e aprovadas
- Autenticação JWT; perfis **Admin** (tudo + usuários), **Recepcao** (pacientes, agenda, caixa, cadastros),
  **Profissional** (agenda própria, acompanhamentos, insumos usados na consulta).
- Bloqueio de conflito: um profissional não pode ter duas consultas sobrepostas (exceto canceladas).
- Status da consulta: Agendada, Confirmada, Concluida, Cancelada, Faltou.
- Dias de atendimento por profissional (dias da semana); demais dias bloqueados no calendário.
- Serviço tem duração em múltiplos de 30 min; consulta ocupa N slots.
- Ao **concluir** consulta: lançamento automático de **entrada** no caixa (valor do serviço) e **baixa de estoque**
  dos insumos usados. Compras de insumo: entrada de estoque com opção de lançar **saída** no caixa.
- Migrations automáticas na subida; seed de usuário admin inicial (credenciais em `.env.example`).

## Escolhas do construtor (calls de Claude, não discutidas)
- .NET 10, EF Core + Npgsql, BCrypt para senhas.
- React 19 + Vite + TypeScript + React Router; CSS próprio (sem framework de UI).
- Horário tratado como hora local da clínica (sem fuso), armazenado como `timestamp without time zone`.
- Valores em `numeric(12,2)`.

## Não-objetivos
Faturamento fiscal/NF, convênios, notificações por SMS/WhatsApp, multi-clínica, relatórios avançados.
