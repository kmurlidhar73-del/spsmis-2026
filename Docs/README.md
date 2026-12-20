# SPS MIS (Samaj Pragati Sahayog)

A web application for the NGO Samaj Pragati Sahayog (SPS). It keeps the master
data (states, districts, locations, villages, households, members, land
records, staff, vendors, funders, structures, SOR rates) and the Watershed
program estimates.

This folder (`docs/`) explains the project for the next developer. Keep it
up to date: change the notes in the same commit as the code they describe.

| File | What it explains |
|---|---|
| `README.md` | This file: what the project is, how to run it, folder map |
| `database.md` | Every estimate table, column rules, views, migrations, backup |

(`estimates.md`, how an estimate is calculated and printed, will be added.)

## Technology

- Front end: React 19 + TypeScript + Vite (`src/`)
- Back end: Node.js + Express 5 + `pg` (`server/`)
- Database: PostgreSQL (the migration files are in `database/migrations/`)

## Running it on a computer

Two terminals are needed, both in the project folder:

1. `npm.cmd run dev` starts the screens at http://localhost:5173
2. `node server/index.cjs` starts the server. After any change to a file in
   `server/`, stop it with Ctrl+C and start it again.

Database settings are in `server/.env` (host, port, database, user,
password). That file is never committed to Git and must never be pasted into
chat, tickets or documents.

To check that the code builds: save all files, then `npm.cmd run build`.

## Folder map

| Folder | Contents |
|---|---|
| `src/` | Screens (React). Masters in `src/masters/`, the Watershed program in `src/programs/watershed/` |
| `src/programs/watershed/estimates/` | Estimate screens: `activities/` (one folder per structure), `components/` (shared pieces such as the Participants box), `export/` (Excel), `pages/` (the workspace) |
| `server/` | Express routes. One file per master; estimates are in `server/programs/watershed/estimates/estimates.cjs` |
| `database/migrations/` | Numbered SQL files (001, 002, ...), one per database change |
| `docs/` | These notes |

## The Input Sheet sub-tabs

A structure that is on its own tables has an Input Sheet with one sub-tab per
table behind the estimate (today Stone Farm Bunding, Diversion Drain, Contour Bund, Farm Bunding, Contour Trench, Boulder Check, Gabion, Farm Pond, Earthen Dam, Stop Dam and Naala Training; the other
structures still have the old single Input Sheet until each is moved):

| Sub-tab | Table | File |
|---|---|---|
| Basic Information | `watershed_estimates` (common) | `components/BasicInformation.tsx`, the same screen for every structure; each structure has a thin file (for example `DiversionDrainBasicInformation.tsx`) that says which Inputs it fills |
| Technical Details | the structure's own table | one file per structure (for example `DiversionDrainTechnical.tsx`) |
| Participants | `estimate_participants` | `components/ParticipantsEditor.tsx` |
| Measurement Sheet | `estimate_boulder_check_readings` (only Boulder Check) | `BoulderCheckMeasurementSheet.tsx` |
| Level Book | `estimate_level_rows` (Earthen Dam and Stop Dam); the bench mark is in the structure's own table | `EarthenDamLevelBook.tsx`, `StopDamLevelBook.tsx` |

Naala Training (209) has only Basic Information, Technical Details and Participants (the Participant Length box is hidden). It has no Drawing tab: print and Excel carry Basic Detail, Quantity Sheet, Abstract and Participant List (Excel also the Input Sheet).

Rules:

- `components/InputSubTabs.tsx` is the shared frame. A sub-tab a structure does
  not need is left out (`hidden: true`).
- All sub-tabs share one draft and are saved together by the one Save button
  of the estimate page. A sub-tab never has a Save button of its own.
- Every sub-tab stays mounted (only hidden), so nothing typed is lost when
  staff move between sub-tabs.
- The number next to a sub-tab name is what is still to fill; a tick means
  complete. Basic Information is counted in `components/commonInputs.ts` (the
  same for every structure); the Technical Details list is in the structure's
  own `...Inputs.ts` file (for example `diversionDrainInputs.ts`).
- A structure with a transportation task uses `components/SorTaskPicker.tsx`
  in its Technical Details sub-tab (see `ContourBundTechnical.tsx`) and passes
  `resetWhenSorChanges={{ transportTaskId: '' }}` to `BasicInformation` in its
  thin Basic Information file, so the task is emptied when the village or the
  SOR changes (a task belongs to one SOR).
- `components/InputFields.tsx` holds the shared boxes (text, number, select,
  read-only) used by these sub-tabs.
- The estimate page shows "Unsaved changes" next to the Save button when
  anything has changed since the estimate was opened or last saved.

## Changing the database

1. Take a backup (see `database.md`, "Backup").
2. Add a new numbered file in `database/migrations/` (next number), with a
   header comment saying what it does and why.
3. Run it once: `node server/run-migration.cjs 0NN_name_of_file.sql`
   The file runs in one transaction: if anything fails, nothing changes.
4. Describe the change in `database.md`.

## Saving the code to GitHub

After each finished form or table, in the project folder:

```
git add -A
git commit -m "short message about what was finished"
git push
```

GitHub stores the code only. The database data is not in GitHub, so it needs
its own backup.

## Code style

- Every file starts with a short comment saying what it does.
- Longer files are divided into sections with a banner comment, for example
  `// ===== Section 4: checking what the Input Sheet sends =====`.
- Names are written in full (no short codes) so that they read easily.


## Participant List: column order and Length

Participant List tab, 5th print page and Excel sheet show the columns in this
order: S.N, Village, Khasra No., Land owner, Area (ha), Ownership, Family ID,
SSSM ID, Participant Name, Category, Type, Length (m), Latitude, Longitude.

Length (m) is asked (Participants box) and shown (list, print page, Excel, with
its Total Length row) only for structures of the Land Development category
(found by the category name in the Structure Master). For every other
category it is hidden everywhere and saved empty. The estimate page works this
out once (`showParticipantLength` in `EstimatesWorkspace.tsx`) and tells the
list through `ParticipantLengthContext` (`components/participants.ts`) and the
Excel export through `ExportData.showLength`. A new structure needs no change.
The sub-tab Input Sheets of Land Development structures call
`participantsToFill(participants, false)`; a future non-Land-Development
structure with sub-tabs must pass `true` there.
