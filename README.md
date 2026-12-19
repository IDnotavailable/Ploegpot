# Kantinepot

A shared drinks tally for a sports team's canteen. Players tap their drinks (€2, €2.50, €3, €4) on their phone, the treasurer records payments (cash or team account) and money handed to the canteen, and everyone sees what is still open. Overpayments go to the team pot instead of becoming credit.

The app is a home-screen web app hosted on GitHub Pages (`docs/`). It talks to a Google Apps Script backend that stores everything in a Google Sheet. No login is needed to use it. The Apps Script `/exec` link also still serves the app directly.

## What is in this repo

| Path | What it is |
|---|---|
| `src/Code.gs` | Server code: sets up the sheet tabs and handles reads and writes |
| `src/Index.html` | The web app (Dutch UI) |
| `docs/` | The GitHub Pages app: `index.html` (generated from `src/Index.html`), `config.js` (your `/exec` URL), manifest, service worker, icons |
| `scripts/build-pages.mjs` | Regenerates `docs/index.html` from `src/Index.html` (`npm run build:pages`) |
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

## Put the app on GitHub Pages

1. **Redeploy the Apps Script** so it has the JSON API (`doPost`). Either run `npm run deploy`, or in the editor paste the new `Code.gs`, then Deploy → Manage deployments → ✏️ → Version: **New version** → Deploy. The `/exec` URL stays the same and the old link keeps working.
2. **Put the `/exec` URL in `docs/config.js`** and commit it.
3. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder `/docs` → Save.** After a minute the app is at `https://<your-username>.github.io/kantinepot/`.
4. Open that URL on your phone and add it to the home screen (iPhone: Safari → Share → Add to Home Screen; Android: Chrome → ⋮ → Install app). It opens full screen with its own icon.

Free GitHub Pages needs a **public** repo, so the `/exec` URL in `config.js` is visible to anyone who finds the repo. Set a team code (below) so that URL alone is not enough to read or change the tally.

## Team code

Everyone enters the team code once; the phone remembers it. The server checks it on every request, for both the GitHub Pages app and the `/exec` link.

- **Set or change it:** open the Google Sheet → menu **Kantinepot → Teamcode instellen** (at least 6 characters; capitals don't matter). Leave it empty to switch the code off. The code is stored in the script's properties (Project Settings → Script properties → `TEAM_CODE`), never in the repo.
- Until a code is set, the app works without one.
- After you change the code, everyone gets the code screen again on their next action.
- On a shared device, use **Teamcode op dit toestel wissen** on the Spelers tab.
- Each wrong attempt takes a second longer, to slow down guessing. Pick something that isn't easy to guess, and share it only in the team chat.

## Everyday workflow

```bash
# edit src/...
npm run build:pages       # only needed when src/Index.html changed
git commit -am "Describe the change"
git push                  # GitHub Pages updates itself
npm run deploy            # only needed when src/Code.gs changed
```

Only `npm run push` without deploying? Then the change is visible only at the editor's test URL (Deploy → Test deployments), not to the team.

Never use "New deployment" for updates. It creates a new URL, and the team would keep using the old one. Always update the existing deployment, which `npm run deploy` does.

## Optional: deploy from GitHub

This only updates the Apps Script backend; GitHub Pages already updates on every push. The workflow in `.github/workflows/deploy.yml` runs on every push to `main` that touches `src/`, and can also be started by hand from the Actions tab. Add these repository secrets:

| Secret | Value |
|---|---|
| `CLASPRC_JSON` | The contents of `~/.clasprc.json` after `npx clasp login` |
| `SCRIPT_ID` | Your Script ID |
| `DEPLOYMENT_ID` | Your Deployment ID |

`CLASPRC_JSON` holds a token that can change your Google Apps Script projects. Repository secrets are not visible to visitors of a public repo, but anyone you give write access to the repo could use them through a workflow. Remove the secret if you stop using this.

## Fresh install (new sheet)

1. Create an empty Google Sheet, open Extensions → Apps Script and copy its Script ID into `.clasp.json`.
2. `npm run push`, then run `setup` once from the editor and accept the permissions.
3. Deploy → New deployment → Web app, Execute as: Me, Who has access: Anyone. Put the Deployment ID in `deployment.env`.

To change the player list for a new team, edit `SPELERS` in `src/Code.gs` before running `setup`, or add players in the app afterwards.
