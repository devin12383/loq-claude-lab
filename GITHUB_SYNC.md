# GitHub Sync & Lovable Handoff Instructions

## Push Current Work to GitHub
Run these commands in PowerShell RIGHT NOW before doing anything else:

```powershell
cd C:\dev\legend-open-quest
git add .
git commit -m "Visual fixes: Press Start 2P font, pixelated sprites, ground tiles, dungeon colors, fairy respawn, candle flame, reference database"
git push
```

If git push asks for credentials:
- Username: devin12383
- Password: use your GitHub personal access token (not your password)
- To create a token: github.com → Settings → Developer Settings → Personal Access Tokens → Generate New Token

## Verify It Worked
Go to: https://github.com/devin12383/legend-open-quest
You should see today's date on the latest commit.

## When Lovable Tokens Restore
1. Go to lovable.dev and open your project
2. Click the GitHub button
3. It will show the latest commits from the repo
4. Lovable will be fully up to date with all Cowork/Codex changes
5. You can continue in Lovable OR keep using Cowork — both read from the same GitHub repo

## Important: Always Push After Every Session
After any Cowork or Codex session:
```powershell
cd C:\dev\legend-open-quest
git add .
git commit -m "brief description of what changed"
git push
```

Never let more than one session go without pushing.
