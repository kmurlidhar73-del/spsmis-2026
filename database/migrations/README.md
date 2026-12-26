# Database migrations — how they work

Every table, rule and trigger of the database lives in the numbered `.sql`
files in these folders. The runner builds a database by running the files
in number order:

    node server/run-migration.cjs            run files not run yet
    node server/run-migration.cjs --status   show what is done / pending
    node server/run-migration.cjs --baseline NNN   mark files up to NNN as done

Each file runs inside one transaction (all or nothing). The runner remembers
the file NAME in `public.schema_migrations`, so a file that already ran is
never run again, even if you edit it.

## Where the rules are (state on 25 Dec 2026)

The table-creation files themselves hold the final rules, so a NEW database
needs nothing extra:

- `001_create_states`  State Census Code = 2 digits
- `002_create_districts`  District Census Code = 3 digits, unique in the country
- `004_create_subdistricts`  Sub-District Census Code = 5 digits, unique
- `005_create_panchayats`  Panchayat name unique inside Block + Sub-District
- `007_create_villages`  Village Census Code = 6 digits (000001 to 799999), unique; Village name unique inside a Panchayat
- `009_create_households_members`  Family SSSM ID = 8 digits, Member SSSM ID = 9 digits, bank account 9-18 digits, Job Card numbers cleaned (no spaces, CAPITALS) on every save
- `017_create_vendors`  PAN, GST, PIN, phone and account formats; PAN, GST and bank account unique

Members of one Household may share a bank account (the Household owns it);
that rule is in file 009 and must not be turned into a "one account, one
member" rule.

## The existing test database

A database built before 25 Dec 2026 already ran the old versions of those
files. It was brought to the new state ONCE by hand with:

    node server/run-upgrade.cjs database/upgrades/2026-12-25_apply_rules_to_existing_database.sql

That script is NOT a migration. When the test data is emptied and the
database is created again (drop, create, run migrations), delete the folder
`database/upgrades` and the file `server/run-upgrade.cjs`. They are not
needed on a new database.

## Adding a new change from now on

1. Write a NEW numbered file in the right folder (next free number: 045).
2. Never edit a file that was already run on a database that holds data you
   want to keep; add a new file instead.
3. Run `node server/run-migration.cjs`.
