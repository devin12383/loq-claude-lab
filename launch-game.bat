@echo off
setlocal EnableDelayedExpansion

REM Legend Open Quest desktop launcher.
REM   1. Builds a fresh production bundle (vite -> dist/).
REM   2. Starts `npx serve dist -p 8080 -s` minimized in the background.
REM   3. Polls http://localhost:8080 until the server responds.
REM   4. Launches Chrome in --app mode against the bundle.
REM   5. Waits for Chrome to exit, then kills the serve process tree.

cd /d "%~dp0"

echo.
echo === Legend Open Quest launcher ===
echo.

REM Sprint 22.5 Item 1: kill any stale `serve dist` from a previous run BEFORE
REM rebuilding so the new build doesn't race a port-bound zombie. Same tight
REM CommandLine pattern as the cleanup pass at the end of the file (avoids
REM matching unrelated `mcp-server-filesystem\dist\...` processes).
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match '\bserve\b\s+dist\b' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1

echo [1/4] Building production bundle (npm run build)...
call npm run build
if errorlevel 1 (
  echo.
  echo ============================================
  echo  BUILD FAILED -- see errors above. Aborting.
  echo ============================================
  echo.
  pause
  exit /b 1
)

echo.
echo [2/4] Starting local server: npx serve dist -p 8080 -s
set "SERVE_TITLE=LegendOpenQuestServe_%RANDOM%%RANDOM%"
start "%SERVE_TITLE%" /MIN cmd /c "npx --yes serve dist -p 8080 -s"

echo [3/4] Polling http://localhost:8080 (up to 120s)...
powershell -NoProfile -Command "$ok=$false; for ($i=0; $i -lt 240; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://localhost:8080 -ErrorAction Stop; if ($r.StatusCode -eq 200) { $ok=$true; break } } catch { } Start-Sleep -Milliseconds 500 } if (-not $ok) { exit 1 }"
if errorlevel 1 (
  echo.
  echo  Server did not respond within 120s. Cleaning up and aborting.
  taskkill /FI "WINDOWTITLE eq %SERVE_TITLE%" /T /F >nul 2>&1
  powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match '\bserve\b\s+dist\b' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1
  pause
  exit /b 1
)

echo [4/4] Launching Chrome in app mode...
REM Sprint 22.5 Item 1: cache-buster URL + Chrome no-cache flags. The
REM ?v=%RANDOM%%RANDOM% query string forces Chrome to skip the disk-cached
REM index.html entry on every launch; --disable-application-cache and
REM --disk-cache-size=1 keep the in-process cache from shadowing the new
REM bundle for the rest of the session.
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --app=http://localhost:8080/?v=%RANDOM%%RANDOM% --disable-application-cache --disk-cache-size=1 --window-size=1280,800 --user-data-dir=%LOCALAPPDATA%\LegendOpenQuestChrome

echo Waiting for Chrome to close...
powershell -NoProfile -Command "$marker='LegendOpenQuestChrome'; for ($i=0; $i -lt 30; $i++) { if (Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match $marker }) { break } Start-Sleep -Milliseconds 500 } while (Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match $marker }) { Start-Sleep -Seconds 1 }"

echo Chrome closed. Stopping local server...
REM Primary cleanup: kill the cmd window we started for serve, plus its descendants.
taskkill /FI "WINDOWTITLE eq %SERVE_TITLE%" /T /F >nul 2>&1
REM Belt-and-braces: kill any orphan node.exe whose command line still names our serve.
REM Tight pattern (\bserve\b\s+dist\b) avoids matching 'mcp-server-filesystem\dist\...'.
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match '\bserve\b\s+dist\b' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1

echo Done.
endlocal
exit /b 0
