-- Sample data for local development only. Fake people, fake money. Never run on the live database.
-- Sign in locally as any of these with the dev login (DEV_LOGIN=true in backend/.env).

insert into terms (id, label, starts_on, ends_on, is_current) values
  (1, 'AY 2025-2026 · 2nd Sem', '2026-01-12', '2026-05-30', false),
  (2, 'AY 2026-2027 · 1st Sem', '2026-08-03', '2026-12-19', true)
on conflict (id) do nothing;
select setval('terms_id_seq', (select max(id) from terms));

insert into users (id, email, name, roles, joined_term_id) values
  (1, 'admin.sample@xu.edu.ph',        'Alex Admin',      '{admin,officer}', 1),
  (2, 'treasurer.sample@my.xu.edu.ph', 'Tess Treasurer',  '{treasurer}',     1),
  (3, 'officer.sample@my.xu.edu.ph',   'Owen Officer',    '{officer}',       1),
  (4, 'member.sample@my.xu.edu.ph',    'Mia Member',      '{member}',        2),
  (5, 'head.sample@my.xu.edu.ph',      'Hana Head',       '{member}',        2)
on conflict (id) do nothing;
select setval('users_id_seq', (select max(id) from users));

insert into projects (id, term_id, title, description, venue, starts_on, ends_on, status, head_id, created_by) values
  (1, 1, 'Intramurals Skills Clinic', 'Two-day skills clinic for new members.', 'XU Grandstand', '2026-03-07', '2026-03-08', 'cleared', 5, 3),
  (2, 2, 'Fall Tryouts 2026',           'Open tryouts for new members.', 'XU Field', '2026-12-20', '2026-12-20', 'draft', 5, 3)
on conflict (id) do nothing;
select setval('projects_id_seq', (select max(id) from projects));

-- Local databases seeded before Hana existed keep their old heads, because the inserts above skip them.
-- The email check stops these from handing a project to someone else who already holds id 5.
update projects set head_id = 5 where id = 1 and head_id = 4
  and exists (select 1 from users where id = 5 and email = 'head.sample@my.xu.edu.ph');
update projects set head_id = 5 where id = 2 and head_id = 3
  and exists (select 1 from users where id = 5 and email = 'head.sample@my.xu.edu.ph');

-- Opening balance: ₱5,000.00
insert into ledger_entries (id, entry_type, amount_centavos, category, description, occurred_on,
  balance_before, balance_after, created_by, confirmed_by)
values (1, 'addition', 500000, 'opening_balance', 'Opening balance carried over', '2026-01-12', 0, 500000, 2, 2)
on conflict (id) do nothing;
select setval('ledger_entries_id_seq', (select max(id) from ledger_entries));
update ledger_state set balance_centavos = 500000 where id = 1;
