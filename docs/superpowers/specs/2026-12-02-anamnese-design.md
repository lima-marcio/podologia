# Ficha de anamnese — design

Status: proposta, aguardando aprovação.

## Intenção
Registrar de forma estruturada o histórico de saúde e a avaliação dos pés do paciente,
hoje limitados ao campo livre "Observações clínicas". O usuário pediu um **modelo comum de
podologia** (não há ficha própria da clínica para copiar).

Legenda: **[pedido]** = definido pelo usuário; **[proposta]** = decisão minha, a confirmar.

## Objetivos
- [pedido] Ficha de anamnese no padrão comum de podologia, ligada ao paciente.
- [proposta] Versões com data: cada revisão salva uma nova versão; a anterior fica guardada
  e pode ser consultada (histórico clínico não é sobrescrito).
- [proposta] Alertas visíveis fora da ficha: diabetes, alergias, anticoagulante, marcapasso,
  gestante e sensibilidade diminuída/ausente aparecem como selos na ficha do paciente e no
  detalhe da consulta.

## Não-objetivos (primeira versão)
- Desenho interativo dos pés (mapa clicável) — substituído por campos por pé (direito/esquerdo).
- Assinatura digital do paciente — fica uma confirmação marcada pelo profissional.
- Impressão / PDF da ficha.
- Campos configuráveis pela clínica (o modelo é fixo no código).
- Anexar fotos.

## Conteúdo da ficha (modelo comum)
1. **Queixa principal** — texto.
2. **Saúde geral**
   - Diabetes: não / tipo 1 / tipo 2; usa insulina (sim/não); glicemia controlada (sim/não/não sabe).
   - Hipertensão; problemas circulatórios / varizes; cardiopatia; marcapasso; gestante;
     doença infectocontagiosa (sim/não + qual) — cada um sim/não.
   - Uso de anticoagulante (sim/não).
   - Alergias (sim/não + quais: medicamentos, látex, produtos).
   - Medicamentos em uso; cirurgias em pés/pernas; outras doenças — texto.
3. **Hábitos**
   - Profissão / tempo em pé; calçado mais usado (social, tênis, salto, sandália/chinelo,
     bota/EPI, outro); número do calçado; tipo de meia; atividade física; tabagismo (sim/não);
     como corta as unhas — texto ou seleção.
4. **Avaliação dos pés** (por pé, direito e esquerdo)
   - Pele: hiperqueratose/calosidade, fissuras, micose interdigital, verruga plantar,
     hiperidrose, anidrose, bromidrose — marcar.
   - Unhas: onicocriptose (encravada), onicomicose, onicogrifose, onicólise, unha em telha — marcar.
   - Deformidades: hálux valgo (joanete), dedos em garra/martelo — marcar.
   - Arco plantar: normal / plano / cavo. Pisada: neutra / pronada / supinada.
   - Sensibilidade (monofilamento): preservada / diminuída / ausente / não avaliada.
   - Perfusão: pulsos palpáveis (sim/não), temperatura (normal/fria/quente), edema (sim/não).
   - Observações do exame — texto.
5. **Conduta e orientações** — texto.
6. **Confirmação** — "Paciente confirmou que as informações são verdadeiras" (marcar), data e
   profissional que registrou (automáticos).

## Permissões [proposta]
| Ação | Admin | Recepção | Profissional |
|---|---|---|---|
| Ver ficha completa e versões | ✔ | | ✔ (qualquer paciente) |
| Criar nova versão | ✔ | | ✔ |
| Ver selos de alerta | ✔ | ✔ | ✔ |

Recepção não vê o conteúdo clínico, só os alertas (dados de saúde são sensíveis pela LGPD).
Profissional vê a ficha de qualquer paciente porque pode atender qualquer um.
A questão anterior — Profissional ver a lista completa de pacientes — continua em aberto.

## Abordagem técnica [proposta]
- Nova entidade `Anamnesis`: `Id`, `PatientId`, `Version` (1, 2, …), `CreatedAt`,
  `ProfessionalId`, `PatientConfirmed`, e o conteúdo da ficha num documento tipado
  gravado como `jsonb` (EF Core JSON mapping). Só inserção: editar = criar nova versão.
- Alternativa descartada: uma coluna por campo (~60 colunas, migração a cada ajuste do modelo).
- Endpoints: `GET /api/patients/{id}/anamnesis` (última), `GET …/anamnesis/versions`,
  `GET …/anamnesis/versions/{version}`, `POST …/anamnesis` (nova versão),
  `GET /api/patients/{id}/alerts` (selos, liberado à Recepção).
- Número de versão calculado dentro de transação com trava por paciente
  (mesmo padrão de `DbLocks`), com índice único `(PatientId, Version)`.
- Frontend: aba/seção "Anamnese" na ficha do paciente (formulário em seções, visualização da
  última versão, lista de versões); selos de alerta em `PatientDetail` e `AppointmentDetail`.
- O campo "Observações clínicas" do cadastro continua existindo.

## Testes
- Serviço: cria versão 1 e 2; última versão correta; alertas derivados da última versão;
  validação (diabetes "não" ignora campos de insulina, etc.).
- Acesso: Recepção recebe 403 no conteúdo e 200 nos alertas; Profissional e Admin 200.
- Concorrência (Postgres, gated por `PODOLOGIA_TEST_DB`): dois salvamentos simultâneos geram
  versões 2 e 3, sem duplicar.
- Ponta a ponta no navegador: preencher, salvar, revisar, ver selos na agenda.
