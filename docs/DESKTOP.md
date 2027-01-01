# FoodFPS for Windows

## One-time setup
1. On your own computer: `bunx tauri signer generate -w foodfps.key` (choose a password). Keep the key outside the repo and back it up. If it is lost, installed copies can never be updated.
2. GitHub, Settings, Secrets and variables, Actions.
   - Secrets: `TAURI_SIGNING_PRIVATE_KEY` (contents of `foodfps.key`), `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`.
   - Variable: `TAURI_UPDATER_PUBKEY` (contents of `foodfps.key.pub`).

## Release
`git tag v1.0.0 && git push origin v1.0.0`. The tag sets the app version. Each release needs a higher number. The updater reads the repo's "latest" release, so do not publish other non-prerelease releases in this repo.

## Install and update
Download `FoodFPS-Setup-x64.exe` from Releases. It installs per user, without administrator rights. The app checks at launch and every 30 minutes. A launch-time update installs itself if you have not clicked or typed yet; otherwise you choose Restart now or Later.

## Limits
- The installer has no Windows code-signing certificate, so SmartScreen can warn on download. Updater signing does not change that.
- Google, Apple and Microsoft sign-in are hidden in the app; their redirect does not return to it. Username and password sign-in is the supported route.
- There is no server in the app (same as the static website), so the server-side reCAPTCHA check cannot run. After more than 3 sign-in attempts in a minute, wait a minute.
- Windows 10 or 11 with WebView2; the installer downloads WebView2 if it is missing.

## Check before announcing a release
Sign in, play a solo and a multiplayer mode, test mouse lock and voice chat, then publish a higher version and confirm the older install updates.
