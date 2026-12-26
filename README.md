# Quorum

Quorum keeps every project proposal, budget, liquidation report and receipt of a student organization in one place, together with a live budget ledger. Officers upload documents, the Treasurer audits them and confirms the money in and out, and every member can see the balance and exactly where the funds went. Records stay after each year's officers hand over.

> Status: the backend and the screens are built and tested, and the screens have been checked in a browser at phone, tablet and desktop widths with local sample data. Google sign-in, Cloudflare R2 and a real PostgreSQL database are not tried yet, and nothing is deployed.

## Step 0: Install the tools (one time only)
- Node.js 22 or newer: https://nodejs.org
- pnpm:

```powershell
npm install -g pnpm
```

- Git: https://git-scm.com

### Check everything installed

```powershell
node --version
```

```powershell
pnpm --version
```

```powershell
git --version
```

## Step 1: Download this project

```powershell
git clone https://github.com/EthanKhanUzeeee/Quorum.git
```

```powershell
cd Quorum
```

## Step 2: Set up the database
No install needed: on your laptop the backend uses a built-in Postgres (PGlite).

```powershell
cd backend
```

```powershell
pnpm install
```

```powershell
Copy-Item .env.example .env
```

```powershell
pnpm db:setup
```

## Step 3: Start the backend (the API)
In `backend/`:

```powershell
pnpm dev
```

It runs at http://localhost:3001. Leave this window open.

## Step 4: Start the frontend (the website)
Open a second PowerShell window in the project folder:

```powershell
cd frontend
```

```powershell
pnpm install
```

```powershell
Copy-Item .env.example .env
```

```powershell
pnpm dev --port 5174
```

## Step 5: Open the website 🎉
Go to http://localhost:5174. Locally you can use a test sign-in (Member, Project head, Treasurer, Officer or Admin; fake people listed in `sql/README.md`) because `DEV_LOGIN=true` in `backend/.env`.

Prototype setting: with `OPEN_ROLE_SWITCH=true` in the backend env, everyone gets a "Choose how to enter" page (Member, Project head, Treasurer, Officer, Admin) right after signing in. Leave it off for real use.

## Words you'll see
- **Term**: an academic semester, e.g. "AY 2026-2027 · 1st Sem".
- **Project Head / Co-Head**: the people running one project; they can edit it.
- **Pre-event documents**: Project Proposal, Budget Proposal, Student Agreement Form.
- **Post-event documents**: Liquidation Report, Documentation Report, Evaluation.
- **Audit**: the Treasurer checks a Budget Proposal or Liquidation Report and locks it.
- **Reserved**: money held for an approved project until it is liquidated.
- **Ledger**: the list of every addition and deduction, with the balance before and after.
- **Reversal**: a new entry that cancels a wrong one (entries are never deleted).

## Who can do what
| Role | Can |
|---|---|
| Member | See the ledger, receipts, projects and documents (not Student Agreement Forms) |
| Project Head / Co-Head | Edit their project, upload its documents, log signatures |
| Officer | Everything a head can, on every project; create and cancel projects |
| Treasurer | Audit documents, confirm figures into the ledger, add and reverse entries |
| Admin | Add and remove people, set roles, create terms |

Anyone with a verified `@my.xu.edu.ph` or `@xu.edu.ph` Google account can sign in and joins as a Member; nobody has to be added first. An Admin can turn an account off, which blocks it from signing in.

## Put it online
Later, with the deploy-render skill: a Render static site (frontend), a Render web service (backend), Render Postgres, Cloudflare R2 for files and a Google OAuth client ID.

## Using Claude Code?
The plan is in `.work/plan.md`, tickets in `.work/tasks/`.
