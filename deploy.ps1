$pat = $env:NETLIFY_PAT
$siteId = $env:NETLIFY_SITE_ID
if (-not $pat) { Write-Host "NETLIFY_PAT not set" -ForegroundColor Red; exit 1 }
if (-not $siteId) { Write-Host "NETLIFY_SITE_ID not set" -ForegroundColor Red; exit 1 }
cd C:\dev-local\legend-open-quest
$branch = git branch --show-current
if (-not $branch) { Write-Host "No branch" -ForegroundColor Red; exit 1 }
Write-Host ""
Write-Host "Branch: $branch" -ForegroundColor Cyan
Write-Host "Step 1/3 - pushing to GitHub..." -ForegroundColor Yellow
git push -u origin $branch
if ($LASTEXITCODE -ne 0) { Write-Host "Push failed" -ForegroundColor Red; exit 1 }
Write-Host ""
Write-Host "Step 2/3 - setting Netlify production branch..." -ForegroundColor Yellow
$headers = @{ "Authorization" = "Bearer $pat"; "Content-Type" = "application/json" }
$body = @{ build_settings = @{ repo_branch = $branch } } | ConvertTo-Json
try {
  Invoke-RestMethod -Method Patch -Uri "https://api.netlify.com/api/v1/sites/$siteId" -Headers $headers -Body $body | Out-Null
  Write-Host "Production branch set to $branch" -ForegroundColor Green
} catch { Write-Host "API failed: $_" -ForegroundColor Red; exit 1 }
Write-Host ""
Write-Host "Step 3/3 - triggering build..." -ForegroundColor Yellow
try {
  $build = Invoke-RestMethod -Method Post -Uri "https://api.netlify.com/api/v1/sites/$siteId/builds" -Headers $headers
  Write-Host "Build queued: $($build.id)" -ForegroundColor Green
} catch { Write-Host "Trigger failed (push webhook may still build): $_" -ForegroundColor Yellow }
Write-Host ""
Write-Host "Live URL: https://legend-open-quest.netlify.app" -ForegroundColor Cyan
Write-Host "Build status: https://app.netlify.com/projects/legend-open-quest/deploys" -ForegroundColor Cyan
"https://legend-open-quest.netlify.app" | Set-Clipboard
Write-Host "URL copied to clipboard" -ForegroundColor Green
