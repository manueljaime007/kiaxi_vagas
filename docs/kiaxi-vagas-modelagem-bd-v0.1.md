# Kiaxi Vagas — Especificação da Base de Dados

**Versão:** 0.1  
**SGBD proposto:** PostgreSQL  
**ORM proposto:** Prisma  
**Contexto:** Projeto académico para apresentação na Jornada Científica.

> Este documento consolida a proposta de modelagem discutida. É uma proposta técnica para um protótipo académico, não uma especificação oficial do ISPKiaxi. Regras institucionais ainda não confirmadas devem ser tratadas como hipóteses e validadas antes de uma eventual implementação institucional.

---

# 1. Objetivo e princípios

O Kiaxi Vagas é uma plataforma de oportunidades profissionais destinada à comunidade académica. A proposta contempla estudantes, empresas e representantes empresariais, bem como administração da plataforma.

Princípios adotados:

- Separar a conta de autenticação (`users`) dos perfis de estudante e das empresas.
- Uma empresa pode ter vários representantes; um representante pode estar associado a várias empresas.
- Uma empresa pode atuar em vários setores.
- Uma candidatura pertence a um estudante e a uma vaga específica.
- Guardar o histórico de alterações de estado das candidaturas.
- Armazenar ficheiros num serviço externo e manter na base de dados os respetivos metadados.
- Utilizar constraints e chaves estrangeiras para proteger a integridade dos dados.
- Recolher apenas os dados pessoais necessários. O BI, em particular, exige proteção e uma finalidade explícita.

## 1.1. Convenções

- `PK`: chave primária.
- `FK`: chave estrangeira.
- `UNIQUE`: valor ou combinação de valores que não pode repetir.
- `NULL`: campo opcional.
- `TIMESTAMPTZ`: data e hora com fuso horário.
- `JSONB`: dados estruturados em JSON no PostgreSQL.
- Os exemplos de UUID, nomes, emails, NIFs e telefones são fictícios.
- Campos `created_at` e `updated_at` são apresentados nas tabelas em que fazem parte da proposta.
- UUIDv7 pode ser considerado para identificadores, mas UUIDv4 também é uma opção válida.

## 1.2. Estado das tabelas

- **Essencial:** necessária para o fluxo principal proposto.
- **Recomendada:** acrescenta uma capacidade importante.
- **Opcional:** pode ser introduzida quando existir necessidade.

---

# 2. Visão geral das tabelas

| Módulo | Tabelas | Quantidade |
| --- | --- | :---: |
| Autenticação e permissões | `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `user_identities` | 6 |
| Alunos | `students`, `academic_programs`, `student_phones`, `student_documents` | 4 |
| Empresas | `companies`, `company_members`, `company_phones`, `company_documents`, `sectors`, `company_sectors` | 6 |
| Localização | `provinces`, `municipalities` | 2 |
| Ficheiros | `files` | 1 |
| Vagas | `vacancies`, `work_schedules` | 2 |
| Candidaturas | `applications`, `application_documents`, `application_status_history` | 3 |
| Notificações | `notifications`, `notification_recipients` | 2 |
| Administração | `activity_logs`, `reports` | 2 |
| **Total** | | **28** |

O total representa o modelo potencial completo. Não significa que todas as tabelas tenham de ser implementadas na primeira versão.

---

# 3. Papéis, permissões e estados

## 3.1. Papéis globais (`roles`)

Os papéis globais identificam responsabilidades gerais da conta no sistema.

| Papel | Descrição |
| --- | --- |
| `ADMIN` | Administrador da plataforma, responsável pela gestão global |
| `STUDENT` | Estudante que consulta vagas e submete candidaturas |

O papel de recrutador não precisa de ser global. É contextual à empresa e é guardado em `company_members.membership_role`.

## 3.2. Papéis dentro de uma empresa

| Papel | Descrição |
| --- | --- |
| `OWNER` | Responsável principal pela conta da empresa na plataforma |
| `RECRUITER` | Gere vagas e acompanha candidaturas |
| `VIEWER` | Consulta informações autorizadas, sem poderes de gestão |

## 3.3. Permissões (`permissions`)

As permissões representam ações concretas. Exemplos:

| Permissão | Descrição |
| --- | --- |
| `vacancies.view` | Consultar vagas |
| `vacancies.create` | Criar vagas |
| `vacancies.update` | Editar vagas |
| `vacancies.delete` | Eliminar ou arquivar vagas, conforme a regra definida |
| `applications.view` | Consultar candidaturas |
| `applications.evaluate` | Avaliar candidatos |
| `companies.approve` | Aprovar empresas |
| `users.manage` | Gerir utilizadores |

As permissões efetivas devem considerar também o contexto da empresa. Um recrutador só pode gerir os recursos das empresas às quais está associado.

## 3.4. Estados e enums propostos

Os valores abaixo são propostas de domínio. Podem ser implementados como PostgreSQL ENUM ou como `VARCHAR` com validação e constraints. A decisão deve ser consistente em todo o projeto.

| Campo | Valores propostos |
| --- | --- |
| `users.status` | `ACTIVE`, `INACTIVE`, `SUSPENDED`, `PENDING` |
| `students.academic_status` | `ACTIVE`, `GRADUATED`, `SUSPENDED`, `INACTIVE` |
| `students.verification_status` | `PENDING`, `VERIFIED`, `REJECTED` |
| `companies.approval_status` | `PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED` |
| `company_members.membership_role` | `OWNER`, `RECRUITER`, `VIEWER` |
| `company_members.status` | `PENDING`, `ACTIVE`, `INACTIVE`, `REVOKED` |
| `vacancies.employment_type` | `INTERNSHIP`, `FULL_TIME`, `PART_TIME`, `TEMPORARY`, `CONTRACT`, `FREELANCE` |
| `vacancies.workplace_type` | `ONSITE`, `REMOTE`, `HYBRID` |
| `vacancies.status` | `DRAFT`, `PUBLISHED`, `CLOSED`, `CANCELLED`, `ARCHIVED` |
| `work_schedules.shift` | `MORNING`, `AFTERNOON`, `NIGHT`, `FLEXIBLE` |
| `applications.status` | `SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `ACCEPTED`, `REJECTED`, `WITHDRAWN` |
| `reports.reason` | `FRAUD`, `INAPPROPRIATE_CONTENT`, `MISLEADING_INFORMATION`, `OTHER` |
| `reports.status` | `PENDING`, `UNDER_REVIEW`, `RESOLVED`, `DISMISSED` |

---

# 4. Modelo detalhado das tabelas

## 4.1. Autenticação e permissões

### 4.1.1. `users` — Essencial

**Descrição:** representa todas as contas que podem autenticar-se no sistema. Admins também utilizam esta infraestrutura, mas não precisam de ter perfil de estudante ou de empresa.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador da conta (PK) |
| `name` | VARCHAR(150) | Sim | Nome de apresentação |
| `email` | VARCHAR(255) | Sim | Email de acesso |
| `password_hash` | VARCHAR(255) | Sim | Palavra-passe armazenada como hash |
| `email_verified_at` | TIMESTAMPTZ | Não | Data de verificação do email |
| `status` | ENUM | Sim | Estado da conta |
| `last_login_at` | TIMESTAMPTZ | Não | Último acesso |
| `created_at` | TIMESTAMPTZ | Sim | Data de criação |
| `updated_at` | TIMESTAMPTZ | Sim | Data da última atualização |
| `deleted_at` | TIMESTAMPTZ | Não | Data de eliminação lógica, se aplicável |

**UNIQUE:** `email`.

**Exemplo de registo:**

```json
{
  "id": "0193a100-0000-7000-8000-000000000001",
  "name": "Ana Manuel",
  "email": "ana.manuel@example.test",
  "password_hash": "$argon2id$...hash-ficticio...",
  "email_verified_at": "2026-12-18T09:00:00Z",
  "status": "ACTIVE",
  "last_login_at": null,
  "created_at": "2026-12-18T08:30:00Z",
  "updated_at": "2026-12-18T09:00:00Z",
  "deleted_at": null
}
```

**Fluxo:** quando alguém cria uma conta, o sistema cria primeiro um registo em `users`. Depois, conforme o tipo de conta, cria o perfil correspondente em `students` ou associa a conta a uma empresa em `company_members`. A palavra-passe nunca é guardada em texto simples.

### 4.1.2. `roles` — Recomendada

**Descrição:** catálogo dos papéis globais disponíveis.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `name` | VARCHAR(80) | Sim | Nome do papel |
| `slug` | VARCHAR(80) | Sim | Identificador textual |
| `description` | TEXT | Não | Descrição |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |

**UNIQUE:** `name`, `slug`.

**Exemplo:**

```json
{
  "id": "0193a200-0000-7000-8000-000000000001",
  "name": "Student",
  "slug": "student",
  "description": "Conta de estudante da plataforma",
  "created_at": "2026-12-18T08:00:00Z",
  "updated_at": "2026-12-18T08:00:00Z"
}
```

**Fluxo:** os papéis são dados de configuração inicial (seed). O sistema cria, por exemplo, `ADMIN` e `STUDENT` antes de atribuir papéis às contas.

### 4.1.3. `permissions` — Recomendada

**Descrição:** catálogo das operações que podem ser autorizadas.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `name` | VARCHAR(100) | Sim | Nome único da permissão |
| `description` | TEXT | Não | Descrição |
| `module` | VARCHAR(80) | Sim | Módulo ao qual pertence |
| `created_at` | TIMESTAMPTZ | Sim | Criação |

**UNIQUE:** `name`.

**Exemplo:**

```json
{
  "id": "0193a300-0000-7000-8000-000000000001",
  "name": "vacancies.create",
  "description": "Permite criar vagas",
  "module": "vacancies",
  "created_at": "2026-12-18T08:00:00Z"
}
```

**Fluxo:** as permissões são criadas como dados de configuração. A aplicação verifica as permissões do papel antes de permitir uma operação.

### 4.1.4. `user_roles` — Recomendada, se uma conta puder ter vários papéis globais

**Descrição:** tabela associativa entre utilizadores e papéis globais.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `user_id` | UUID | Sim | FK → `users.id` |
| `role_id` | UUID | Sim | FK → `roles.id` |
| `assigned_by` | UUID | Não | FK → `users.id`, quem atribuiu |
| `assigned_at` | TIMESTAMPTZ | Sim | Data de atribuição |

**PK composta:** (`user_id`, `role_id`).

**Exemplo:**

```json
{
  "user_id": "0193a100-0000-7000-8000-000000000001",
  "role_id": "0193a200-0000-7000-8000-000000000001",
  "assigned_by": null,
  "assigned_at": "2026-12-18T08:35:00Z"
}
```

**Fluxo:** depois de criar a conta, o sistema associa-lhe o papel adequado. A associação só pode ser criada se o utilizador e o papel existirem.

### 4.1.5. `role_permissions` — Recomendada

**Descrição:** tabela associativa entre papéis e permissões.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `role_id` | UUID | Sim | FK → `roles.id` |
| `permission_id` | UUID | Sim | FK → `permissions.id` |
| `created_at` | TIMESTAMPTZ | Sim | Data de associação |

**PK composta:** (`role_id`, `permission_id`).

**Exemplo:**

```json
{
  "role_id": "0193a200-0000-7000-8000-000000000001",
  "permission_id": "0193a300-0000-7000-8000-000000000001",
  "created_at": "2026-12-18T08:05:00Z"
}
```

**Fluxo:** durante a configuração inicial, associa-se cada permissão aos papéis que a podem executar. Por exemplo, `vacancies.create` pode ser atribuído ao papel administrativo e, quando aplicável, às capacidades de recrutamento no contexto da empresa.

### 4.1.6. `user_identities` — Opcional

**Descrição:** guarda identidades de autenticação externa, como Google ou GitHub.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `user_id` | UUID | Sim | FK → `users.id` |
| `provider` | VARCHAR(50) | Sim | Fornecedor, por exemplo `google` |
| `provider_user_id` | VARCHAR(255) | Sim | Identificador da conta no fornecedor |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |

**UNIQUE:** (`provider`, `provider_user_id`).

**Exemplo:**

```json
{
  "id": "0193a600-0000-7000-8000-000000000001",
  "user_id": "0193a100-0000-7000-8000-000000000001",
  "provider": "google",
  "provider_user_id": "google-sub-123456",
  "created_at": "2026-12-18T09:10:00Z",
  "updated_at": "2026-12-18T09:10:00Z"
}
```

**Fluxo:** quando a autenticação externa for ativada, o sistema associa a identidade fornecida pelo serviço externo à conta interna. Não se deve assumir que o email externo, por si só, é sempre suficiente para associar contas sem validação.

---

## 4.2. Alunos

### 4.2.1. `students` — Essencial

**Descrição:** representa o perfil académico de um utilizador.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `user_id` | UUID | Sim | FK → `users.id`, UNIQUE |
| `student_number` | VARCHAR(30) | Sim | Número de processo institucional |
| `first_name` | VARCHAR(100) | Sim | Primeiro nome |
| `middle_name` | VARCHAR(100) | Não | Nome intermédio |
| `last_name` | VARCHAR(100) | Sim | Apelido |
| `birth_date` | DATE | Não | Data de nascimento |
| `bi_number` | VARCHAR(50) | Não | Número de BI, apenas se necessário |
| `academic_program_id` | UUID | Não | FK → `academic_programs.id` |
| `academic_status` | VARCHAR(30) | Sim | Situação académica |
| `verification_status` | VARCHAR(30) | Sim | Estado de verificação |
| `verified_at` | TIMESTAMPTZ | Não | Data de verificação |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |

**UNIQUE:** `user_id`, `student_number`.

**Exemplo:**

```json
{
  "id": "0193b100-0000-7000-8000-000000000001",
  "user_id": "0193a100-0000-7000-8000-000000000001",
  "student_number": "2026-01234",
  "first_name": "Ana",
  "middle_name": "Paula",
  "last_name": "Manuel",
  "birth_date": "2005-04-12",
  "bi_number": null,
  "academic_program_id": "0193b200-0000-7000-8000-000000000001",
  "academic_status": "ACTIVE",
  "verification_status": "PENDING",
  "verified_at": null,
  "created_at": "2026-12-18T08:40:00Z",
  "updated_at": "2026-12-18T08:40:00Z"
}
```

**Fluxo:** o estudante cria uma conta em `users`; o sistema cria o perfil em `students`, regista o número de processo e deixa a verificação pendente até que o processo definido para o protótipo seja concluído.

> O número de processo é o identificador académico proposto. O BI não deve ser utilizado como palavra-passe nem recolhido sem finalidade clara. Não se deve reproduzir o mecanismo de autenticação do sistema de notas.

### 4.2.2. `academic_programs` — Opcional

**Descrição:** catálogo de cursos ou programas académicos.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `name` | VARCHAR(150) | Sim | Nome do curso |
| `code` | VARCHAR(30) | Sim | Código do curso |
| `description` | TEXT | Não | Descrição |
| `is_active` | BOOLEAN | Sim | Indica se está disponível |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |

**UNIQUE:** `code`.

**Exemplo:**

```json
{
  "id": "0193b200-0000-7000-8000-000000000001",
  "name": "Engenharia Informática",
  "code": "ENG-INF",
  "description": "Programa académico de Engenharia Informática",
  "is_active": true,
  "created_at": "2026-12-18T08:00:00Z",
  "updated_at": "2026-12-18T08:00:00Z"
}
```

**Fluxo:** os cursos são inseridos como dados de referência. No registo do aluno, o curso é selecionado a partir deste catálogo. A existência desta tabela permite filtros e critérios de elegibilidade futuros, mas não implica que os recrutadores tenham acesso indiscriminado ao histórico académico.

### 4.2.3. `student_phones` — Essencial

**Descrição:** guarda um ou mais contactos telefónicos de cada estudante.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `student_id` | UUID | Sim | FK → `students.id` |
| `phone_number` | VARCHAR(25) | Sim | Número telefónico |
| `label` | VARCHAR(30) | Não | Pessoal, alternativo, trabalho, etc. |
| `is_primary` | BOOLEAN | Sim | Indica o contacto principal |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |

**UNIQUE/constraints:** índice único parcial para garantir apenas um telefone principal por estudante.

**Exemplo:**

```json
[
  {
    "id": "0193b300-0000-7000-8000-000000000001",
    "student_id": "0193b100-0000-7000-8000-000000000001",
    "phone_number": "+244923000001",
    "label": "Pessoal",
    "is_primary": true,
    "created_at": "2026-12-18T08:42:00Z",
    "updated_at": "2026-12-18T08:42:00Z"
  },
  {
    "id": "0193b300-0000-7000-8000-000000000002",
    "student_id": "0193b100-0000-7000-8000-000000000001",
    "phone_number": "+244944000002",
    "label": "Alternativo",
    "is_primary": false,
    "created_at": "2026-12-18T08:42:00Z",
    "updated_at": "2026-12-18T08:42:00Z"
  }
]
```

**Fluxo:** cada telefone é inserido como uma linha independente. Ao definir um novo telefone como principal, a aplicação deve retirar essa condição do telefone principal anterior, dentro de uma transação.

### 4.2.4. `student_documents` — Recomendada

**Descrição:** associa ficheiros ao perfil do estudante, como CVs e certificados.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `student_id` | UUID | Sim | FK → `students.id` |
| `file_id` | UUID | Sim | FK → `files.id` |
| `document_type` | VARCHAR(40) | Sim | Tipo de documento |
| `title` | VARCHAR(150) | Não | Nome de apresentação |
| `is_primary` | BOOLEAN | Sim | Documento principal |
| `created_at` | TIMESTAMPTZ | Sim | Criação |

**Exemplo:**

```json
{
  "id": "0193b400-0000-7000-8000-000000000001",
  "student_id": "0193b100-0000-7000-8000-000000000001",
  "file_id": "0193f100-0000-7000-8000-000000000001",
  "document_type": "CV",
  "title": "Currículo — dezembro 2026",
  "is_primary": true,
  "created_at": "2026-12-18T09:00:00Z"
}
```

**Fluxo:** o estudante envia um ficheiro; o sistema cria primeiro o registo em `files` e depois associa-o ao perfil em `student_documents`.

---

## 4.3. Empresas

### 4.3.1. `companies` — Essencial

**Descrição:** representa as empresas registadas na plataforma. A empresa não tem credenciais próprias; os seus representantes autenticam-se através de `users`.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `name` | VARCHAR(180) | Sim | Nome oficial |
| `trade_name` | VARCHAR(180) | Não | Nome comercial ou curto |
| `slug` | VARCHAR(200) | Sim | Identificador URL |
| `nif` | VARCHAR(30) | Sim | Número de identificação fiscal |
| `email` | VARCHAR(255) | Sim | Email institucional |
| `description` | TEXT | Não | Descrição da empresa |
| `website` | VARCHAR(255) | Não | Website |
| `logo_file_id` | UUID | Não | FK → `files.id` |
| `province_id` | UUID | Não | FK → `provinces.id` |
| `municipality_id` | UUID | Não | FK → `municipalities.id` |
| `neighborhood` | VARCHAR(120) | Não | Bairro |
| `street` | VARCHAR(180) | Não | Rua |
| `approval_status` | VARCHAR(30) | Sim | Estado de aprovação |
| `approved_at` | TIMESTAMPTZ | Não | Data de aprovação |
| `approved_by` | UUID | Não | FK → `users.id` |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |
| `deleted_at` | TIMESTAMPTZ | Não | Eliminação lógica |

**UNIQUE:** `slug`, `nif`.

**Exemplo:**

```json
{
  "id": "0193c100-0000-7000-8000-000000000001",
  "name": "Kwanza Digital, Lda.",
  "trade_name": "Kwanza Digital",
  "slug": "kwanza-digital",
  "nif": "5000000000",
  "email": "contacto@example.test",
  "description": "Empresa fictícia de tecnologia e consultoria.",
  "website": "https://example.test",
  "logo_file_id": null,
  "province_id": "0193d100-0000-7000-8000-000000000001",
  "municipality_id": "0193d200-0000-7000-8000-000000000001",
  "neighborhood": "Maianga",
  "street": "Rua Exemplo",
  "approval_status": "PENDING",
  "approved_at": null,
  "approved_by": null,
  "created_at": "2026-12-18T10:00:00Z",
  "updated_at": "2026-12-18T10:00:00Z",
  "deleted_at": null
}
```

**Fluxo:** o representante autenticado preenche o formulário da empresa. A aplicação cria o registo com `approval_status = PENDING`. Um administrador pode posteriormente aprovar ou rejeitar o registo. Apenas empresas aprovadas devem poder publicar vagas, conforme a regra proposta para o protótipo.

### 4.3.2. `company_members` — Essencial

**Descrição:** representa os utilizadores autorizados a gerir uma empresa.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `company_id` | UUID | Sim | FK → `companies.id` |
| `user_id` | UUID | Sim | FK → `users.id` |
| `job_title` | VARCHAR(100) | Não | Cargo na empresa |
| `membership_role` | VARCHAR(30) | Sim | Papel dentro da empresa |
| `status` | VARCHAR(30) | Sim | Estado da associação |
| `invited_by` | UUID | Não | FK → `users.id` |
| `accepted_at` | TIMESTAMPTZ | Não | Data de aceitação |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |

**UNIQUE:** (`company_id`, `user_id`).

**Exemplo:**

```json
{
  "id": "0193c200-0000-7000-8000-000000000001",
  "company_id": "0193c100-0000-7000-8000-000000000001",
  "user_id": "0193a100-0000-7000-8000-000000000001",
  "job_title": "Responsável de Recursos Humanos",
  "membership_role": "OWNER",
  "status": "ACTIVE",
  "invited_by": null,
  "accepted_at": "2026-12-18T10:00:00Z",
  "created_at": "2026-12-18T10:00:00Z",
  "updated_at": "2026-12-18T10:00:00Z"
}
```

**Fluxo:** depois de criar a empresa, o sistema associa o utilizador que a registou como primeiro representante, normalmente com papel `OWNER`. Mais tarde, esse representante pode convidar outros utilizadores, atribuindo-lhes `RECRUITER` ou `VIEWER`.

### 4.3.3. `company_phones` — Essencial

**Descrição:** guarda os contactos telefónicos de uma empresa.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `company_id` | UUID | Sim | FK → `companies.id` |
| `phone_number` | VARCHAR(25) | Sim | Número |
| `label` | VARCHAR(30) | Não | Comercial, RH, geral, etc. |
| `is_primary` | BOOLEAN | Sim | Contacto principal |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |

**Exemplo:**

```json
{
  "id": "0193c300-0000-7000-8000-000000000001",
  "company_id": "0193c100-0000-7000-8000-000000000001",
  "phone_number": "+244923000003",
  "label": "Recursos Humanos",
  "is_primary": true,
  "created_at": "2026-12-18T10:00:00Z",
  "updated_at": "2026-12-18T10:00:00Z"
}
```

**Fluxo:** cada número inserido no formulário gera uma linha. A regra do telefone principal é igual à dos estudantes: apenas um principal por empresa.

### 4.3.4. `company_documents` — Opcional

**Descrição:** guarda referências aos documentos utilizados na validação da empresa.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `company_id` | UUID | Sim | FK → `companies.id` |
| `file_id` | UUID | Sim | FK → `files.id` |
| `document_type` | VARCHAR(50) | Sim | Tipo de documento |
| `title` | VARCHAR(150) | Não | Nome de apresentação |
| `created_at` | TIMESTAMPTZ | Sim | Criação |

**Exemplo:**

```json
{
  "id": "0193c400-0000-7000-8000-000000000001",
  "company_id": "0193c100-0000-7000-8000-000000000001",
  "file_id": "0193f100-0000-7000-8000-000000000002",
  "document_type": "COMPANY_REGISTRATION",
  "title": "Comprovativo de registo comercial",
  "created_at": "2026-12-18T10:05:00Z"
}
```

**Fluxo:** se o processo de aprovação exigir documentos, o representante envia o ficheiro. O sistema cria o registo em `files` e associa-o à empresa nesta tabela.

### 4.3.5. `sectors` — Essencial

**Descrição:** catálogo de setores de atividade.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `name` | VARCHAR(120) | Sim | Nome |
| `slug` | VARCHAR(140) | Sim | Identificador URL |
| `description` | TEXT | Não | Descrição |
| `is_active` | BOOLEAN | Sim | Disponibilidade |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |

**UNIQUE:** `slug`.

**Exemplo:**

```json
{
  "id": "0193c500-0000-7000-8000-000000000001",
  "name": "Tecnologia e Informática",
  "slug": "tecnologia-informatica",
  "description": "Empresas ligadas a tecnologia, software e serviços informáticos.",
  "is_active": true,
  "created_at": "2026-12-18T08:00:00Z",
  "updated_at": "2026-12-18T08:00:00Z"
}
```

**Fluxo:** os setores são inseridos previamente como dados de referência. No formulário de registo, a empresa seleciona um ou vários setores existentes.

### 4.3.6. `company_sectors` — Recomendada

**Descrição:** tabela associativa entre empresas e setores. Permite que uma empresa atue em vários setores.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `company_id` | UUID | Sim | FK → `companies.id` |
| `sector_id` | UUID | Sim | FK → `sectors.id` |
| `is_primary` | BOOLEAN | Sim | Indica o setor principal |
| `created_at` | TIMESTAMPTZ | Sim | Data de associação |

**PK composta:** (`company_id`, `sector_id`).

**Exemplo:**

```json
[
  {
    "company_id": "0193c100-0000-7000-8000-000000000001",
    "sector_id": "0193c500-0000-7000-8000-000000000001",
    "is_primary": true,
    "created_at": "2026-12-18T10:00:00Z"
  },
  {
    "company_id": "0193c100-0000-7000-8000-000000000001",
    "sector_id": "0193c500-0000-7000-8000-000000000002",
    "is_primary": false,
    "created_at": "2026-12-18T10:00:00Z"
  }
]
```

**Fluxo:** quando a empresa seleciona vários setores no formulário, a aplicação cria uma linha por setor. Um índice único parcial pode garantir que exista no máximo um setor principal por empresa.

---

## 4.4. Localização

### 4.4.1. `provinces` — Recomendada

**Descrição:** catálogo de províncias.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `name` | VARCHAR(100) | Sim | Nome da província |
| `code` | VARCHAR(20) | Não | Código |
| `created_at` | TIMESTAMPTZ | Sim | Criação |

**UNIQUE:** `name` (ou `code`, se existir um catálogo oficial de códigos).

**Exemplo:**

```json
{
  "id": "0193d100-0000-7000-8000-000000000001",
  "name": "Luanda",
  "code": "LUA",
  "created_at": "2026-12-18T08:00:00Z"
}
```

**Fluxo:** as províncias são dados de referência carregados previamente. O formulário da empresa permite selecionar uma província.

### 4.4.2. `municipalities` — Recomendada

**Descrição:** catálogo de municípios pertencentes a uma província.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `province_id` | UUID | Sim | FK → `provinces.id` |
| `name` | VARCHAR(100) | Sim | Nome do município |
| `created_at` | TIMESTAMPTZ | Sim | Criação |

**UNIQUE:** (`province_id`, `name`).

**Exemplo:**

```json
{
  "id": "0193d200-0000-7000-8000-000000000001",
  "province_id": "0193d100-0000-7000-8000-000000000001",
  "name": "Maianga",
  "created_at": "2026-12-18T08:00:00Z"
}
```

**Fluxo:** depois de selecionar a província, o formulário apresenta os municípios associados. A aplicação deve validar que o município escolhido pertence à província selecionada.

---

## 4.5. Ficheiros

### 4.5.1. `files` — Recomendada

**Descrição:** guarda metadados e referências de ficheiros armazenados num serviço externo. O conteúdo binário não é guardado diretamente nesta tabela.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `original_name` | VARCHAR(255) | Sim | Nome original |
| `storage_key` | VARCHAR(500) | Sim | Identificador/caminho no serviço de armazenamento |
| `storage_provider` | VARCHAR(50) | Sim | Fornecedor, por exemplo ImageKit ou S3 |
| `mime_type` | VARCHAR(120) | Sim | Tipo MIME |
| `size_bytes` | BIGINT | Sim | Tamanho em bytes |
| `extension` | VARCHAR(20) | Não | Extensão |
| `checksum` | VARCHAR(128) | Não | Hash para verificação de integridade |
| `uploaded_by` | UUID | Sim | FK → `users.id` |
| `created_at` | TIMESTAMPTZ | Sim | Data do upload |
| `deleted_at` | TIMESTAMPTZ | Não | Eliminação lógica |

**Exemplo:**

```json
{
  "id": "0193f100-0000-7000-8000-000000000001",
  "original_name": "curriculo-ana.pdf",
  "storage_key": "kiaxi-vagas/students/ana/curriculo-ana.pdf",
  "storage_provider": "S3",
  "mime_type": "application/pdf",
  "size_bytes": 245760,
  "extension": "pdf",
  "checksum": "sha256:ficticio",
  "uploaded_by": "0193a100-0000-7000-8000-000000000001",
  "created_at": "2026-12-18T09:00:00Z",
  "deleted_at": null
}
```

**Fluxo:** o utilizador envia o ficheiro; a API valida tamanho e tipo, envia-o ao serviço de armazenamento e cria o registo em `files` com a referência devolvida pelo fornecedor. As tabelas de perfil, empresa e candidatura referenciam esse registo.

---

## 4.6. Vagas

### 4.6.1. `vacancies` — Essencial

**Descrição:** representa oportunidades profissionais publicadas por empresas.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `company_id` | UUID | Sim | FK → `companies.id` |
| `created_by` | UUID | Sim | FK → `users.id` |
| `sector_id` | UUID | Não | FK → `sectors.id` |
| `title` | VARCHAR(180) | Sim | Título da vaga |
| `slug` | VARCHAR(200) | Sim | Identificador URL |
| `summary` | VARCHAR(300) | Não | Resumo |
| `description` | TEXT | Sim | Descrição completa |
| `requirements` | TEXT | Não | Requisitos |
| `responsibilities` | TEXT | Não | Responsabilidades |
| `benefits` | TEXT | Não | Benefícios |
| `employment_type` | VARCHAR(30) | Sim | Tipo de vínculo |
| `workplace_type` | VARCHAR(20) | Sim | Modalidade de trabalho |
| `number_of_positions` | SMALLINT | Sim | Número de posições |
| `workplace_location` | VARCHAR(255) | Não | Local de trabalho |
| `salary_min` | NUMERIC(12,2) | Não | Remuneração mínima |
| `salary_max` | NUMERIC(12,2) | Não | Remuneração máxima |
| `salary_currency` | CHAR(3) | Não | Código da moeda |
| `application_deadline` | TIMESTAMPTZ | Sim | Prazo de candidatura |
| `status` | VARCHAR(30) | Sim | Estado da vaga |
| `published_at` | TIMESTAMPTZ | Não | Data de publicação |
| `closed_at` | TIMESTAMPTZ | Não | Data de encerramento |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |
| `deleted_at` | TIMESTAMPTZ | Não | Eliminação lógica |

**UNIQUE:** `slug` (ou combinação com `company_id`, se os slugs forem únicos apenas dentro de cada empresa).

**CHECK recomendadas:**

- `number_of_positions > 0`.
- `salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max`.

**Exemplo:**

```json
{
  "id": "0193e100-0000-7000-8000-000000000001",
  "company_id": "0193c100-0000-7000-8000-000000000001",
  "created_by": "0193a100-0000-7000-8000-000000000001",
  "sector_id": "0193c500-0000-7000-8000-000000000001",
  "title": "Estagiário de Desenvolvimento Web",
  "slug": "estagiario-desenvolvimento-web",
  "summary": "Oportunidade de estágio para estudantes de informática.",
  "description": "Descrição fictícia da oportunidade e da equipa.",
  "requirements": "Conhecimentos básicos de HTML, CSS e JavaScript.",
  "responsibilities": "Apoiar a equipa no desenvolvimento de aplicações.",
  "benefits": "Acompanhamento técnico e experiência profissional.",
  "employment_type": "INTERNSHIP",
  "workplace_type": "HYBRID",
  "number_of_positions": 2,
  "workplace_location": "Luanda",
  "salary_min": null,
  "salary_max": null,
  "salary_currency": null,
  "application_deadline": "2027-02-28T23:59:00Z",
  "status": "PUBLISHED",
  "published_at": "2026-12-18T11:00:00Z",
  "closed_at": null,
  "created_at": "2026-12-18T10:30:00Z",
  "updated_at": "2026-12-18T11:00:00Z",
  "deleted_at": null
}
```

**Fluxo:** um representante com papel e permissões adequados cria a vaga em estado `DRAFT`. Depois de preencher e validar os campos, publica-a. A publicação só é permitida se a empresa estiver aprovada e o utilizador tiver autorização para gerir vagas dessa empresa.

### 4.6.2. `work_schedules` — Opcional

**Descrição:** define um ou vários horários associados a uma vaga. O turno é separado do tipo de vínculo e da modalidade de trabalho.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `vacancy_id` | UUID | Sim | FK → `vacancies.id` |
| `shift` | VARCHAR(30) | Sim | Turno |
| `start_time` | TIME | Não | Hora de início |
| `end_time` | TIME | Não | Hora de término |
| `description` | VARCHAR(200) | Não | Informação adicional |
| `created_at` | TIMESTAMPTZ | Sim | Criação |

**Exemplo:**

```json
[
  {
    "id": "0193e200-0000-7000-8000-000000000001",
    "vacancy_id": "0193e100-0000-7000-8000-000000000001",
    "shift": "MORNING",
    "start_time": "08:00:00",
    "end_time": "12:00:00",
    "description": "Horário de estágio da manhã",
    "created_at": "2026-12-18T10:30:00Z"
  },
  {
    "id": "0193e200-0000-7000-8000-000000000002",
    "vacancy_id": "0193e100-0000-7000-8000-000000000001",
    "shift": "AFTERNOON",
    "start_time": "13:00:00",
    "end_time": "17:00:00",
    "description": "Horário de estágio da tarde",
    "created_at": "2026-12-18T10:30:00Z"
  }
]
```

**Fluxo:** ao criar ou editar uma vaga, o representante pode adicionar horários. Cada horário gera uma linha associada à vaga.

---

## 4.7. Candidaturas

### 4.7.1. `applications` — Essencial

**Descrição:** representa uma candidatura submetida por um estudante a uma vaga.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `student_id` | UUID | Sim | FK → `students.id` |
| `vacancy_id` | UUID | Sim | FK → `vacancies.id` |
| `cv_file_id` | UUID | Sim | FK → `files.id` |
| `cover_letter` | TEXT | Não | Carta de apresentação |
| `status` | VARCHAR(30) | Sim | Estado da candidatura |
| `submitted_at` | TIMESTAMPTZ | Sim | Data de submissão |
| `withdrawn_at` | TIMESTAMPTZ | Não | Data de retirada |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |

**UNIQUE:** (`student_id`, `vacancy_id`).

**Exemplo:**

```json
{
  "id": "0193e300-0000-7000-8000-000000000001",
  "student_id": "0193b100-0000-7000-8000-000000000001",
  "vacancy_id": "0193e100-0000-7000-8000-000000000001",
  "cv_file_id": "0193f100-0000-7000-8000-000000000001",
  "cover_letter": "Tenho interesse nesta oportunidade e pretendo desenvolver experiência na área.",
  "status": "SUBMITTED",
  "submitted_at": "2026-12-18T12:00:00Z",
  "withdrawn_at": null,
  "updated_at": "2026-12-18T12:00:00Z"
}
```

**Fluxo:** o estudante escolhe uma vaga publicada, seleciona o CV e submete a candidatura. A aplicação verifica se a vaga aceita candidaturas, se o prazo não terminou e se já existe uma candidatura do mesmo estudante para a mesma vaga. A operação cria a candidatura e o primeiro registo de histórico dentro de uma transação.

### 4.7.2. `application_documents` — Opcional

**Descrição:** associa documentos adicionais a uma candidatura.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `application_id` | UUID | Sim | FK → `applications.id` |
| `file_id` | UUID | Sim | FK → `files.id` |
| `document_type` | VARCHAR(40) | Sim | Tipo de documento |
| `created_at` | TIMESTAMPTZ | Sim | Criação |

**UNIQUE recomendada:** (`application_id`, `file_id`).

**Exemplo:**

```json
{
  "id": "0193e400-0000-7000-8000-000000000001",
  "application_id": "0193e300-0000-7000-8000-000000000001",
  "file_id": "0193f100-0000-7000-8000-000000000003",
  "document_type": "CERTIFICATE",
  "created_at": "2026-12-18T12:00:00Z"
}
```

**Fluxo:** se a vaga solicitar certificados ou outros anexos, cada ficheiro é carregado em `files` e associado à candidatura nesta tabela.

### 4.7.3. `application_status_history` — Essencial

**Descrição:** guarda todas as alterações do estado de uma candidatura.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `application_id` | UUID | Sim | FK → `applications.id` |
| `previous_status` | VARCHAR(30) | Não | Estado anterior |
| `new_status` | VARCHAR(30) | Sim | Novo estado |
| `changed_by` | UUID | Sim | FK → `users.id` |
| `reason` | TEXT | Não | Justificação |
| `created_at` | TIMESTAMPTZ | Sim | Data da alteração |

**Exemplo:**

```json
[
  {
    "id": "0193e500-0000-7000-8000-000000000001",
    "application_id": "0193e300-0000-7000-8000-000000000001",
    "previous_status": null,
    "new_status": "SUBMITTED",
    "changed_by": "0193a100-0000-7000-8000-000000000001",
    "reason": "Candidatura submetida pelo estudante.",
    "created_at": "2026-12-18T12:00:00Z"
  },
  {
    "id": "0193e500-0000-7000-8000-000000000002",
    "application_id": "0193e300-0000-7000-8000-000000000001",
    "previous_status": "SUBMITTED",
    "new_status": "UNDER_REVIEW",
    "changed_by": "0193a100-0000-7000-8000-000000000002",
    "reason": "Candidatura encaminhada para análise.",
    "created_at": "2026-12-19T09:00:00Z"
  }
]
```

**Fluxo:** sempre que o estado de uma candidatura mudar, a aplicação atualiza `applications.status` e insere uma linha em `application_status_history`, na mesma transação. O histórico não deve ser editado para apagar decisões anteriores.

---

## 4.8. Notificações

### 4.8.1. `notifications` — Recomendada

**Descrição:** guarda o conteúdo de uma notificação, sem definir diretamente os destinatários.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `type` | VARCHAR(80) | Sim | Tipo de notificação |
| `title` | VARCHAR(180) | Sim | Título |
| `body` | TEXT | Sim | Conteúdo |
| `data` | JSONB | Não | Metadados adicionais |
| `created_at` | TIMESTAMPTZ | Sim | Criação |

**Exemplo:**

```json
{
  "id": "0193f200-0000-7000-8000-000000000001",
  "type": "APPLICATION_STATUS_CHANGED",
  "title": "A tua candidatura está em análise",
  "body": "A empresa iniciou a análise da tua candidatura.",
  "data": {
    "application_id": "0193e300-0000-7000-8000-000000000001",
    "vacancy_id": "0193e100-0000-7000-8000-000000000001"
  },
  "created_at": "2026-12-19T09:00:00Z"
}
```

**Fluxo:** quando ocorre um evento relevante, a aplicação cria uma notificação. Os metadados podem indicar a candidatura ou vaga relacionada.

### 4.8.2. `notification_recipients` — Recomendada

**Descrição:** relaciona notificações com as contas que as recebem.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `notification_id` | UUID | Sim | FK → `notifications.id` |
| `user_id` | UUID | Sim | FK → `users.id` |
| `read_at` | TIMESTAMPTZ | Não | Data em que foi lida |
| `created_at` | TIMESTAMPTZ | Sim | Data de entrega |

**UNIQUE:** (`notification_id`, `user_id`).

**Exemplo:**

```json
{
  "id": "0193f300-0000-7000-8000-000000000001",
  "notification_id": "0193f200-0000-7000-8000-000000000001",
  "user_id": "0193a100-0000-7000-8000-000000000001",
  "read_at": null,
  "created_at": "2026-12-19T09:00:00Z"
}
```

**Fluxo:** depois de criar a notificação, a aplicação cria uma linha por destinatário. Quando um utilizador abre a notificação, atualiza `read_at`.

---

## 4.9. Administração e auditoria

### 4.9.1. `activity_logs` — Recomendada

**Descrição:** regista ações relevantes realizadas no sistema. `subject_type` e `subject_id` identificam a entidade afetada de forma polimórfica.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `user_id` | UUID | Não | FK → `users.id`; NULL para ações automáticas |
| `action` | VARCHAR(120) | Sim | Ação executada |
| `subject_type` | VARCHAR(80) | Não | Tipo da entidade afetada |
| `subject_id` | UUID | Não | Identificador da entidade afetada |
| `metadata` | JSONB | Não | Detalhes adicionais |
| `ip_address` | INET | Não | Endereço IP, quando necessário |
| `created_at` | TIMESTAMPTZ | Sim | Data da ação |

**Exemplo:**

```json
{
  "id": "0193f400-0000-7000-8000-000000000001",
  "user_id": "0193a100-0000-7000-8000-000000000002",
  "action": "vacancy.published",
  "subject_type": "Vacancy",
  "subject_id": "0193e100-0000-7000-8000-000000000001",
  "metadata": {
    "previous_status": "DRAFT",
    "new_status": "PUBLISHED"
  },
  "ip_address": "192.0.2.10",
  "created_at": "2026-12-18T11:00:00Z"
}
```

**Fluxo:** quando um utilizador publica uma vaga, a aplicação executa a operação e regista o evento. Os logs devem ser protegidos contra alterações não autorizadas. A referência polimórfica não tem uma FK convencional para a entidade afetada; a aplicação deve controlar a sua validade.

### 4.9.2. `reports` — Recomendada

**Descrição:** regista denúncias ou reclamações sobre uma vaga, empresa ou utilizador. Utiliza FKs explícitas para preservar integridade referencial.

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | UUID | Sim | Identificador (PK) |
| `reporter_id` | UUID | Sim | FK → `users.id`, autor da denúncia |
| `vacancy_id` | UUID | Não | FK → `vacancies.id` |
| `company_id` | UUID | Não | FK → `companies.id` |
| `reported_user_id` | UUID | Não | FK → `users.id` |
| `reason` | VARCHAR(50) | Sim | Motivo |
| `description` | TEXT | Não | Descrição |
| `status` | VARCHAR(30) | Sim | Estado da denúncia |
| `reviewed_by` | UUID | Não | FK → `users.id` |
| `reviewed_at` | TIMESTAMPTZ | Não | Data da análise |
| `resolution_note` | TEXT | Não | Resultado da análise |
| `created_at` | TIMESTAMPTZ | Sim | Criação |
| `updated_at` | TIMESTAMPTZ | Sim | Atualização |

**CHECK obrigatória:** exatamente um entre `vacancy_id`, `company_id` e `reported_user_id` deve estar preenchido.

**Exemplo:**

```json
{
  "id": "0193f500-0000-7000-8000-000000000001",
  "reporter_id": "0193a100-0000-7000-8000-000000000001",
  "vacancy_id": "0193e100-0000-7000-8000-000000000001",
  "company_id": null,
  "reported_user_id": null,
  "reason": "MISLEADING_INFORMATION",
  "description": "A informação apresentada na vaga parece incorreta.",
  "status": "PENDING",
  "reviewed_by": null,
  "reviewed_at": null,
  "resolution_note": null,
  "created_at": "2026-12-20T10:00:00Z",
  "updated_at": "2026-12-20T10:00:00Z"
}
```

**Fluxo:** um utilizador escolhe denunciar uma vaga, empresa ou conta. A aplicação preenche apenas a FK correspondente, valida a regra de destino único e cria a denúncia com estado `PENDING`. Um administrador analisa e atualiza o estado e a nota de resolução.

---

# 5. Constraints e regras de integridade

As constraints devem ser aplicadas na base de dados sempre que possível, e não apenas na validação do frontend.

| Regra | Implementação |
| --- | --- |
| Email não pode repetir | `UNIQUE (users.email)` |
| Número de processo não pode repetir | `UNIQUE (students.student_number)` |
| Uma conta não pode ter dois perfis de estudante | `UNIQUE (students.user_id)` |
| NIF não pode repetir | `UNIQUE (companies.nif)` |
| Slug da empresa não pode repetir | `UNIQUE (companies.slug)` |
| Um utilizador não pode ser associado duas vezes à mesma empresa | `UNIQUE (company_id, user_id)` |
| Um aluno não pode candidatar-se duas vezes à mesma vaga | `UNIQUE (student_id, vacancy_id)` |
| Uma empresa não pode repetir o mesmo setor | PK composta em `company_sectors` |
| Um papel não pode repetir a mesma permissão | PK composta em `role_permissions` |
| Um utilizador não pode repetir o mesmo papel | PK composta em `user_roles` |
| Uma notificação não pode ser entregue duas vezes ao mesmo utilizador | `UNIQUE (notification_id, user_id)` |
| Um estudante só pode ter um telefone principal | Índice único parcial |
| Uma empresa só pode ter um telefone principal | Índice único parcial |
| Uma empresa só pode ter um setor principal | Índice único parcial |
| Uma denúncia deve ter exatamente um destino | `CHECK` em `reports` |
| Remuneração mínima não pode exceder a máxima | `CHECK` em `vacancies` |
| Número de posições deve ser positivo | `CHECK (number_of_positions > 0)` |

## 5.1. Exemplos SQL

### Um telefone principal por estudante

```sql
CREATE UNIQUE INDEX one_primary_phone_per_student
ON student_phones (student_id)
WHERE is_primary = TRUE;
```

### Um telefone principal por empresa

```sql
CREATE UNIQUE INDEX one_primary_phone_per_company
ON company_phones (company_id)
WHERE is_primary = TRUE;
```

### Um setor principal por empresa

```sql
CREATE UNIQUE INDEX one_primary_sector_per_company
ON company_sectors (company_id)
WHERE is_primary = TRUE;
```

### Exatamente um destino por denúncia

```sql
ALTER TABLE reports
ADD CONSTRAINT reports_exactly_one_target
CHECK (
    num_nonnulls(
        vacancy_id,
        company_id,
        reported_user_id
    ) = 1
);
```

### Remuneração mínima inferior ou igual à máxima

```sql
ALTER TABLE vacancies
ADD CONSTRAINT vacancies_valid_salary_range
CHECK (
    salary_min IS NULL
    OR salary_max IS NULL
    OR salary_min <= salary_max
);
```

### Número de posições positivo

```sql
ALTER TABLE vacancies
ADD CONSTRAINT vacancies_positive_positions
CHECK (number_of_positions > 0);
```

## 5.2. Integridade adicional a validar na aplicação

Algumas regras atravessam várias tabelas e exigem lógica transacional:

- O município selecionado deve pertencer à província selecionada.
- A empresa deve estar aprovada antes de publicar uma vaga.
- O utilizador que cria ou altera uma vaga deve pertencer à empresa e ter autorização.
- O CV associado à candidatura deve pertencer ao estudante que se candidata.
- A candidatura só pode ser submetida para uma vaga publicada e dentro do prazo.
- A transição entre estados de candidatura deve seguir regras permitidas.
- Ao alterar o estado de uma candidatura, atualizar `applications` e inserir `application_status_history` na mesma transação.
- Ao alterar o telefone principal, atualizar o anterior e o novo dentro de uma transação.

---

# 6. Fluxo geral de operação: como as tabelas são preenchidas

Esta secção apresenta um cenário completo e fictício, desde a preparação inicial até à avaliação de uma candidatura.

## Etapa 0 — Preparação da plataforma

Antes de os utilizadores entrarem, a aplicação carrega dados de referência e configuração.

| Tabela | Operação | Exemplo |
| --- | --- | --- |
| `roles` | INSERT | Criar `ADMIN` e `STUDENT` |
| `permissions` | INSERT | Criar `vacancies.create`, `companies.approve`, etc. |
| `role_permissions` | INSERT | Associar permissões aos papéis |
| `sectors` | INSERT | Criar Tecnologia, Consultoria, Educação, etc. |
| `provinces` | INSERT | Carregar províncias |
| `municipalities` | INSERT | Carregar municípios associados às províncias |
| `academic_programs` | INSERT | Carregar cursos, se esta funcionalidade for utilizada |

Exemplo de associação de permissões:

```text
Role: ADMIN
  ├── companies.approve
  ├── users.manage
  ├── vacancies.view
  └── applications.view

Role: STUDENT
  ├── vacancies.view
  └── applications.create
```

As permissões empresariais devem também ser verificadas pelo papel e pela associação em `company_members`.

## Etapa 1 — Registo de um estudante

A estudante Ana cria uma conta.

### 1. Criar a conta

`users`:

```json
{
  "id": "user-ana",
  "name": "Ana Manuel",
  "email": "ana@example.test",
  "password_hash": "$argon2id$...",
  "status": "ACTIVE"
}
```

### 2. Atribuir o papel

`user_roles`:

```json
{
  "user_id": "user-ana",
  "role_id": "role-student",
  "assigned_by": null,
  "assigned_at": "2026-12-18T08:35:00Z"
}
```

### 3. Criar o perfil académico

`students`:

```json
{
  "id": "student-ana",
  "user_id": "user-ana",
  "student_number": "2026-01234",
  "first_name": "Ana",
  "middle_name": "Paula",
  "last_name": "Manuel",
  "academic_program_id": "program-informatica",
  "academic_status": "ACTIVE",
  "verification_status": "PENDING"
}
```

### 4. Adicionar telefones

`student_phones`:

```json
[
  {
    "student_id": "student-ana",
    "phone_number": "+244923000001",
    "label": "Pessoal",
    "is_primary": true
  },
  {
    "student_id": "student-ana",
    "phone_number": "+244944000002",
    "label": "Alternativo",
    "is_primary": false
  }
]
```

### 5. Carregar o CV

Primeiro, o ficheiro é enviado para o armazenamento externo e registado em `files`. Depois, a aplicação associa-o ao perfil em `student_documents`.

**Resultado:** Ana tem uma conta, um perfil académico, dois contactos e um CV disponível para candidaturas.

## Etapa 2 — Registo de uma empresa

A empresa fictícia Kwanza Digital pretende publicar oportunidades.

### 1. Criar ou utilizar a conta do representante

O representante já tem uma conta em `users`, ou cria uma nova.

### 2. Criar a empresa

`companies`:

```json
{
  "id": "company-kwanza",
  "name": "Kwanza Digital, Lda.",
  "trade_name": "Kwanza Digital",
  "slug": "kwanza-digital",
  "nif": "5000000000",
  "email": "contacto@example.test",
  "approval_status": "PENDING"
}
```

### 3. Associar o representante

`company_members`:

```json
{
  "company_id": "company-kwanza",
  "user_id": "user-representative",
  "job_title": "Responsável de RH",
  "membership_role": "OWNER",
  "status": "ACTIVE"
}
```

### 4. Registar contactos

`company_phones`:

```json
[
  {
    "company_id": "company-kwanza",
    "phone_number": "+244923000003",
    "label": "Geral",
    "is_primary": true
  },
  {
    "company_id": "company-kwanza",
    "phone_number": "+244944000004",
    "label": "Recursos Humanos",
    "is_primary": false
  }
]
```

### 5. Associar setores

`company_sectors`:

```json
[
  {
    "company_id": "company-kwanza",
    "sector_id": "sector-technology",
    "is_primary": true
  },
  {
    "company_id": "company-kwanza",
    "sector_id": "sector-consulting",
    "is_primary": false
  }
]
```

### 6. Aprovação administrativa

Um administrador analisa os dados e atualiza:

`companies`:

```json
{
  "approval_status": "APPROVED",
  "approved_at": "2026-12-19T10:00:00Z",
  "approved_by": "user-admin"
}
```

A ação é registada em `activity_logs`.

**Resultado:** a empresa está aprovada e o representante pode gerir as suas oportunidades.

## Etapa 3 — Publicação de uma vaga

O representante cria uma oportunidade.

### 1. Criar a vaga

`vacancies`:

```json
{
  "id": "vacancy-web-intern",
  "company_id": "company-kwanza",
  "created_by": "user-representative",
  "sector_id": "sector-technology",
  "title": "Estagiário de Desenvolvimento Web",
  "slug": "estagiario-desenvolvimento-web",
  "employment_type": "INTERNSHIP",
  "workplace_type": "HYBRID",
  "number_of_positions": 2,
  "application_deadline": "2027-02-28T23:59:00Z",
  "status": "DRAFT"
}
```

### 2. Definir horários

`work_schedules`:

```json
[
  {
    "vacancy_id": "vacancy-web-intern",
    "shift": "MORNING",
    "start_time": "08:00:00",
    "end_time": "12:00:00"
  },
  {
    "vacancy_id": "vacancy-web-intern",
    "shift": "AFTERNOON",
    "start_time": "13:00:00",
    "end_time": "17:00:00"
  }
]
```

### 3. Publicar

A aplicação verifica:

- A empresa está aprovada?
- O representante pertence à empresa?
- Tem permissão para gerir vagas?
- Os campos obrigatórios estão preenchidos?
- O prazo é válido?

Se tudo estiver correto, atualiza a vaga para `PUBLISHED` e define `published_at`.

A ação é registada em `activity_logs`.

**Resultado:** a vaga passa a aparecer na área pública de oportunidades.

## Etapa 4 — Candidatura de um estudante

Ana encontra a vaga e decide candidatar-se.

### 1. Selecionar a vaga e o CV

A aplicação obtém o perfil de Ana, o CV escolhido e a vaga publicada.

### 2. Validar a candidatura

Verifica:

- A vaga está publicada?
- O prazo ainda não terminou?
- Ana tem um perfil válido?
- O CV pertence a Ana?
- Ana ainda não se candidatou à vaga?

### 3. Criar a candidatura

`applications`:

```json
{
  "id": "application-ana-web",
  "student_id": "student-ana",
  "vacancy_id": "vacancy-web-intern",
  "cv_file_id": "file-cv-ana",
  "cover_letter": "Tenho interesse nesta oportunidade.",
  "status": "SUBMITTED",
  "submitted_at": "2026-12-20T12:00:00Z"
}
```

### 4. Registar o primeiro estado

`application_status_history`:

```json
{
  "application_id": "application-ana-web",
  "previous_status": null,
  "new_status": "SUBMITTED",
  "changed_by": "user-ana",
  "reason": "Candidatura submetida pelo estudante."
}
```

Estas duas operações devem ocorrer na mesma transação.

### 5. Criar notificações

`notifications`:

```json
{
  "type": "NEW_APPLICATION",
  "title": "Nova candidatura recebida",
  "body": "Foi submetida uma candidatura para a tua vaga."
}
```

`notification_recipients` recebe uma linha para cada representante autorizado que deva ser notificado.

**Resultado:** Ana vê a candidatura na sua área pessoal e os representantes recebem uma notificação.

## Etapa 5 — Análise da candidatura pela empresa

Um recrutador abre a candidatura e inicia a análise.

### 1. Consultar a candidatura

A aplicação verifica se o utilizador está associado à empresa que publicou a vaga e se tem permissão para consultar candidaturas.

### 2. Alterar o estado

`applications`:

```json
{
  "status": "UNDER_REVIEW",
  "updated_at": "2026-12-21T09:00:00Z"
}
```

### 3. Guardar o histórico

`application_status_history`:

```json
{
  "application_id": "application-ana-web",
  "previous_status": "SUBMITTED",
  "new_status": "UNDER_REVIEW",
  "changed_by": "user-recruiter",
  "reason": "Candidatura encaminhada para análise."
}
```

### 4. Notificar a estudante

Criar uma notificação e associá-la à conta de Ana em `notification_recipients`.

**Resultado:** Ana consegue acompanhar o estado da candidatura sem precisar de contactar diretamente a empresa.

## Etapa 6 — Denúncia de conteúdo

Um utilizador encontra uma vaga suspeita.

### 1. Criar a denúncia

`reports`:

```json
{
  "reporter_id": "user-ana",
  "vacancy_id": "vacancy-web-intern",
  "company_id": null,
  "reported_user_id": null,
  "reason": "MISLEADING_INFORMATION",
  "description": "A informação da vaga parece incorreta.",
  "status": "PENDING"
}
```

A constraint garante que apenas um destino está preenchido.

### 2. Análise administrativa

O administrador consulta a denúncia, verifica o conteúdo e atualiza o estado para `RESOLVED` ou `DISMISSED`, preenchendo `reviewed_by`, `reviewed_at` e `resolution_note`.

A decisão pode também ser registada em `activity_logs`.

## Etapa 7 — Auditoria e acompanhamento

Durante as operações anteriores, `activity_logs` regista ações relevantes, por exemplo:

```text
company.created
company.approved
vacancy.created
vacancy.published
application.submitted
application.status_changed
report.created
report.resolved
```

A tabela não substitui as tabelas de negócio. Serve para manter um registo de acontecimentos importantes e permitir auditoria.

---

# 7. Relações principais entre tabelas

| Origem | Relação | Destino |
| --- | :---: | --- |
| `users` | 1:1 | `students` |
| `users` | 1:N | `user_roles` |
| `roles` | 1:N | `user_roles` |
| `roles` | 1:N | `role_permissions` |
| `permissions` | 1:N | `role_permissions` |
| `users` | 1:N | `user_identities` |
| `academic_programs` | 1:N | `students` |
| `students` | 1:N | `student_phones` |
| `students` | 1:N | `student_documents` |
| `files` | 1:N | documentos associados |
| `users` | 1:N | `company_members` |
| `companies` | 1:N | `company_members` |
| `companies` | 1:N | `company_phones` |
| `companies` | 1:N | `company_documents` |
| `companies` | N:M | `sectors`, através de `company_sectors` |
| `provinces` | 1:N | `municipalities` |
| `companies` | 1:N | `vacancies` |
| `vacancies` | 1:N | `work_schedules` |
| `students` | 1:N | `applications` |
| `vacancies` | 1:N | `applications` |
| `applications` | 1:N | `application_documents` |
| `applications` | 1:N | `application_status_history` |
| `notifications` | 1:N | `notification_recipients` |
| `users` | 1:N | `notification_recipients` |
| `users` | 1:N | `activity_logs` |
| `users` | 1:N | `reports` |

---

# 8. Normalização e decisões de modelagem

## 8.1. Primeira Forma Normal (1FN)

Cada campo guarda um valor atómico no contexto definido.

Exemplo: não guardar vários telefones numa única coluna separados por vírgulas. Utilizar `student_phones` e `company_phones`.

## 8.2. Segunda Forma Normal (2FN)

Nas tabelas com chaves primárias compostas, os atributos não-chave devem depender da chave composta completa.

Exemplo: em `company_sectors`, `is_primary` depende da associação entre uma empresa e um setor, não apenas de uma das partes isoladamente.

## 8.3. Terceira Forma Normal (3FN)

Evitar dependências transitivas e repetição de dados de referência.

Exemplo: guardar os setores em `sectors` e relacioná-los com empresas através de `company_sectors`, em vez de repetir nomes de setores em cada registo de empresa.

## 8.4. Integridade referencial

Utilizar FKs, UNIQUE, CHECK e transações para evitar referências inválidas e operações parcialmente concluídas.

---

# 9. Índices recomendados

Além dos índices criados automaticamente por PKs e constraints UNIQUE, considerar índices para consultas frequentes:

| Tabela | Índice/campos | Finalidade |
| --- | --- | --- |
| `students` | `student_number` | Localizar estudante por número de processo |
| `companies` | `approval_status` | Listar empresas por estado |
| `vacancies` | (`status`, `application_deadline`) | Listar vagas disponíveis |
| `vacancies` | `company_id` | Listar vagas de uma empresa |
| `vacancies` | `sector_id` | Filtrar vagas por setor |
| `applications` | `student_id` | Consultar candidaturas de um estudante |
| `applications` | `vacancy_id` | Consultar candidaturas de uma vaga |
| `application_status_history` | (`application_id`, `created_at`) | Consultar histórico cronológico |
| `notification_recipients` | (`user_id`, `read_at`) | Listar notificações não lidas |
| `activity_logs` | (`subject_type`, `subject_id`) | Consultar eventos de uma entidade |
| `reports` | `status` | Listar denúncias pendentes |

Os índices devem ser confirmados com base nas consultas reais e no volume de dados. Não é necessário indexar indiscriminadamente todas as colunas.

---

# 10. Plano de implementação por fases

## Fase 1 — Núcleo funcional

- `users`
- `roles`
- `permissions`
- `user_roles`
- `role_permissions`
- `students`
- `student_phones`
- `companies`
- `company_members`
- `company_phones`
- `sectors`
- `company_sectors`
- `vacancies`
- `applications`
- `files`
- `application_status_history`

## Fase 2 — Complementos importantes

- `academic_programs`
- `student_documents`
- `company_documents`
- `provinces`
- `municipalities`
- `work_schedules`
- `application_documents`
- `notifications`
- `notification_recipients`
- `activity_logs`
- `reports`

## Fase 3 — Evolução

- `user_identities`
- Integrações externas de autenticação.
- Funcionalidades adicionais resultantes da validação com estudantes, empresas e comunidade académica.

A divisão é uma proposta de implementação. Não representa uma obrigação institucional.

---

# 11. Pontos que ainda precisam de validação

Antes de considerar o modelo fechado, esclarecer:

1. Como será verificado que uma pessoa é estudante do ISPKiaxi?
2. O número de processo será validado manualmente ou através de integração com o sistema académico?
3. O curso será obrigatório no perfil ou apenas uma informação opcional?
4. Que documentos serão exigidos às empresas para aprovação?
5. A empresa poderá publicar vagas imediatamente após o registo ou só depois de aprovação?
6. Que tipos de oportunidade serão aceites: estágios, emprego, trabalho temporário, freelance?
7. Que dados do estudante serão visíveis ao recrutador durante uma candidatura?
8. Quais são os estados e as etapas de seleção realmente necessários para o protótipo?

Estas questões devem ser apresentadas como hipóteses e decisões de produto na documentação académica, não como regras oficiais da universidade.

---

# 12. Referências técnicas

- PostgreSQL — documentação oficial: <https://www.postgresql.org/docs/>
- Prisma ORM — documentação oficial: <https://www.prisma.io/docs>
- OWASP Cheat Sheet Series — autenticação e armazenamento de palavras-passe: <https://cheatsheetseries.owasp.org/>
- OWASP ASVS — requisitos de segurança para aplicações: <https://owasp.org/www-project-application-security-verification-standard/>

---

**Fim do documento — Kiaxi Vagas, Modelagem da Base de Dados v0.1.**
