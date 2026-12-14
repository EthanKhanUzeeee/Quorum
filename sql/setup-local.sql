-- Build a local database from scratch with psql (only if you installed PostgreSQL yourself).
-- Most people skip this: `pnpm db:setup` in backend/ does the same on the built-in PGlite database.
-- Run from the sql/ folder:  psql -U postgres -d orgtrack -f setup-local.sql

\i schema.sql
\i seed.sql
