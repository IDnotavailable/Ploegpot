# Kantinepot

A shared drinks tally for a sports team's canteen. Players tap their drinks (€2, €2.50, €3, €4) on their phone, the treasurer records payments (cash or team account) and money handed to the canteen, and everyone sees what is still open. Overpayments go to the team pot instead of becoming credit.

It runs as a Google Apps Script web app with a Google Sheet as the database. No login is needed to use it.

## What is in this repo

| Path | What it is |
|---|---|
| `src/Code.gs` | Server code: sets up the sheet tabs and handles reads and writes |
| `src/Index.html` | The web app (Dutch UI) |
| `src/appsscript.json` | Apps Script manifest: Europe/Brussels time zone, V8, web app runs as the owner and is open to anyone with the link |
| `scripts/deploy.sh` | Pushes `src/` and updates the existing deployment, so the URL stays the same |
| `.github/workflows/deploy.yml` | Optional automatic deploy on push to `main` |

The sheet has three tabs, created by `setup()`:

- **Overzicht**: per player the number of drinks per price, consumed, starting balance, paid and open, plus the cash summary. All formulas, rebuilt automatically when its version changes.
- **Spelers**: player names and a hidden flag.
- **Log**: every entry (drink, payment, team pot, starting balance, canteen payment).

## Connect this repo to your existing script

Your live web app keeps running throughout. Deployments point at a saved version of the script, so pushing code changes nothing for users until you redeploy.

1. Install Node.js 20 or newer, then in this folder:
   ```bash
   npm install
   npx clasp login
   ```
2. Turn on the Apps Script API for your Google account at https://script.google.com/home/usersettings (one time).
3. Find your **Script ID**: in the Apps Script editor, Project Settings (gear icon) → IDs → Script ID.
4. Link the folder:
   ```bash
   cp .clasp.json.example .clasp.json
   # paste your Script ID into .clasp.json
   ```
5. Check that the repo matches what is live before you push anything:
   ```bash
   npx clasp pull
   git diff
   ```
   `clasp pull` overwrites `src/` with the code in the editor. If `git diff` shows changes you made in the editor, commit them. If it shows only the manifest, keep the online version of `appsscript.json` so the web app settings stay exactly as they are now.
6. Find your **Deployment ID**: Deploy → Manage deployments → select the active web app → copy the Deployment ID (or run `npx clasp list-deployments` and take the one that is not `@HEAD`).
   ```bash
   cp deployment.env.example deployment.env
   # paste the Deployment ID into deployment.env
   ```

`.clasp.json` and `deployment.env` are git-ignored, so the IDs stay out of the repo.

## Everyday workflow

```bash
# edit src/...
git commit -am "Describe the change"
npm run deploy            # push + update the existing deployment (same URL)
```

Only `npm run push` without deploying? Then the change is visible only at the editor's test URL (Deploy → Test deployments), not to the team.

Never use "New deployment" for updates. It creates a new URL, and the team would keep using the old one. Always update the existing deployment, which `npm run deploy` does.

## Optional: deploy from GitHub

The workflow in `.github/workflows/deploy.yml` runs on every push to `main` that touches `src/`, and can also be started by hand from the Actions tab. Add these repository secrets:

| Secret | Value |
|---|---|
| `CLASPRC_JSON` | The contents of `~/.clasprc.json` after `npx clasp login` |
| `SCRIPT_ID` | Your Script ID |
| `DEPLOYMENT_ID` | Your Deployment ID |

`CLASPRC_JSON` holds a token that can change your Google Apps Script projects. Keep the repository private if you use this, and remove the secret if you stop using it.

## Fresh install (new sheet)

1. Create an empty Google Sheet, open Extensions → Apps Script and copy its Script ID into `.clasp.json`.
2. `npm run push`, then run `setup` once from the editor and accept the permissions.
3. Deploy → New deployment → Web app, Execute as: Me, Who has access: Anyone. Put the Deployment ID in `deployment.env`.

To change the player list for a new team, edit `SPELERS` in `src/Code.gs` before running `setup`, or add players in the app afterwards.
