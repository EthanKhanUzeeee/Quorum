# sql

The database tables (`schema.sql`), fake sample data (`seed.sql`) and a psql helper (`setup-local.sql`).

## Before you start: install these
- Nothing extra. The backend has a built-in database for your laptop (PGlite), so you do not need to install PostgreSQL.
- Online, the app uses Render Postgres.

## Run them: easy way
In `backend/`:

```powershell
pnpm db:setup
```

This creates every table and adds the sample data to the local database in `backend/.data/`.

## Run them: terminal way
Only if you installed PostgreSQL yourself. In `sql/`:

```powershell
psql -U postgres -d quorum -f setup-local.sql
```

## Sample users
Local dev login only (`DEV_LOGIN=true`). Fake people:

| Email | Roles |
|---|---|
| admin.sample@xu.edu.ph | admin, officer |
| treasurer.sample@my.xu.edu.ph | treasurer |
| officer.sample@my.xu.edu.ph | officer |
| member.sample@my.xu.edu.ph | member |
| head.sample@my.xu.edu.ph | member |

Hana Head (`head.sample`) is the project head of both sample projects. "Project head" is not a role: it is set on each project. Mia (`member.sample`) heads nothing.

## Useful SQL
```sql
select balance_centavos / 100.0 as balance_pesos from ledger_state;
select id, title, status from projects order by id;
select email, roles, active from users order by id;
```

## Common problems
- "relation already exists": the tables are already there. `schema.sql` is safe to run again.
- Never run `seed.sql` on the live database: it adds fake people and fake money.
