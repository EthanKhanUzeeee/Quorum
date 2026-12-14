-- OrgTrack database schema (PostgreSQL 16; also runs on PGlite for local dev and tests).
-- Source of truth for data shapes together with .work/api-contract.md. Only the hub changes it.
-- Money is integer centavos (bigint). Ledger rows are never updated or deleted.

create table if not exists terms (
  id          serial primary key,
  label       text not null unique,             -- "AY 2026-2027 · 1st Sem"
  starts_on   date,
  ends_on     date,
  is_current  boolean not null default false,
  created_at  timestamptz not null default now()
);
-- At most one current term.
create unique index if not exists terms_one_current on terms (is_current) where is_current;

create table if not exists users (
  id              serial primary key,
  email           text not null unique check (email = lower(email)),
  name            text not null default '',
  roles           text[] not null default '{member}'
                  check (roles <@ array['admin','treasurer','officer','member']::text[] and cardinality(roles) > 0),
  joined_term_id  integer references terms(id),
  active          boolean not null default true,
  google_sub      text unique,
  added_by        integer references users(id),
  created_at      timestamptz not null default now(),
  last_login_at   timestamptz
);

-- Every uploaded file (documents, receipts, signed-page photos). Bytes live in storage (local disk or R2).
create table if not exists files (
  id             uuid primary key,
  storage_key    text not null unique,
  original_name  text not null,
  mime           text not null,
  size_bytes     integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  uploaded_by    integer not null references users(id),
  created_at     timestamptz not null default now()
);

create table if not exists projects (
  id                serial primary key,
  term_id           integer not null references terms(id),
  title             text not null,
  description       text not null default '',
  venue             text not null default '',
  starts_on         date,
  ends_on           date,
  status            text not null default 'draft'
                    check (status in ('draft','pre_event','approved','post_event','cleared','cancelled')),
  head_id           integer references users(id),
  co_head_id        integer references users(id),
  execution_notes   text not null default '',
  budget_gap_notes  text not null default '',
  created_by        integer not null references users(id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists projects_term on projects (term_id);

create table if not exists documents (
  id             serial primary key,
  project_id     integer not null references projects(id),
  stage          text not null check (stage in ('pre','post')),
  doc_type       text not null check (doc_type in (
                   'project_proposal','budget_proposal','student_agreement',
                   'liquidation_report','documentation_report','evaluation')),
  version        integer not null check (version >= 1),
  file_id        uuid not null references files(id),
  uploaded_by    integer not null references users(id),
  uploaded_at    timestamptz not null default now(),
  audit_status   text not null check (audit_status in ('not_required','pending','audited','rejected')),
  audited_by     integer references users(id),
  audited_at     timestamptz,
  audit_note     text not null default '',
  locked         boolean not null default false,
  superseded_at  timestamptz,                    -- set when a newer version is uploaded
  unique (project_id, doc_type, version)
);

create table if not exists signatures (
  id             serial primary key,
  project_id     integer not null references projects(id),
  package        text not null check (package in ('pre','post')),
  signatory      text not null check (signatory in ('president','moderator','osa_coordinator')),
  signed_on      date not null,
  photo_file_id  uuid references files(id),
  logged_by      integer not null references users(id),
  logged_at      timestamptz not null default now(),
  unique (project_id, package, signatory)
);

-- Figures read from an OrgTrack template (or typed in) waiting for the Treasurer.
create table if not exists extractions (
  id            serial primary key,
  project_id    integer not null references projects(id),
  document_id   integer references documents(id),
  kind          text not null check (kind in ('budget','liquidation')),
  status        text not null default 'draft' check (status in ('draft','confirmed','discarded')),
  data          jsonb not null,                  -- { rows: ExtractionRow[] } see api-contract
  warnings      jsonb not null default '[]',
  created_by    integer not null references users(id),
  created_at    timestamptz not null default now(),
  confirmed_by  integer references users(id),
  confirmed_at  timestamptz
);

-- Single row holding the live balance; locked FOR UPDATE when posting entries.
create table if not exists ledger_state (
  id                 integer primary key check (id = 1),
  balance_centavos   bigint not null default 0
);
insert into ledger_state (id, balance_centavos) values (1, 0) on conflict (id) do nothing;

create table if not exists ledger_entries (
  id                 serial primary key,
  entry_type         text not null check (entry_type in ('addition','deduction')),
  amount_centavos    bigint not null check (amount_centavos > 0),
  category           text not null check (category in (
                       'opening_balance','dues','fundraising','grant','participant_counterpart',
                       'sponsorship','returned_cash','project_expense','equipment','fees','reversal','other')),
  description        text not null,
  occurred_on        date not null,
  project_id         integer references projects(id),
  extraction_id      integer references extractions(id),
  reverses_entry_id  integer unique references ledger_entries(id),
  receipt_file_id    uuid references files(id),
  balance_before     bigint not null,
  balance_after      bigint not null,
  created_by         integer not null references users(id),
  confirmed_by       integer not null references users(id),   -- always a treasurer
  confirmed_at       timestamptz not null default now()
);
create index if not exists ledger_entries_project on ledger_entries (project_id);

create table if not exists ledger_lines (
  id                   serial primary key,
  entry_id             integer not null references ledger_entries(id),
  position             integer not null,
  particular           text not null,
  quantity             numeric(10,2) not null check (quantity > 0),
  unit_price_centavos  bigint not null check (unit_price_centavos >= 0),
  amount_centavos      bigint not null check (amount_centavos >= 0),
  receipt_file_id      uuid references files(id)
);

-- Funds held for an approved project (set when the Treasurer audits its Budget Proposal).
create table if not exists reserves (
  id                  serial primary key,
  project_id          integer not null unique references projects(id),
  amount_centavos     bigint not null check (amount_centavos >= 0),
  source_document_id  integer references documents(id),
  status              text not null default 'active' check (status in ('active','released')),
  created_at          timestamptz not null default now(),
  released_at         timestamptz,
  released_reason     text check (released_reason in ('liquidated','cancelled'))
);

create table if not exists edit_logs (
  id           serial primary key,
  project_id   integer not null references projects(id),
  editor_id    integer not null references users(id),
  editor_name  text not null,                   -- snapshot at the time of the edit
  note         text not null,                   -- short telemetry line, e.g. "NOTES · execution_notes"
  changes      jsonb not null default '{}',     -- { field: { from, to } }
  created_at   timestamptz not null default now()
);
create index if not exists edit_logs_project on edit_logs (project_id, created_at desc);
