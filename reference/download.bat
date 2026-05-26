@echo off
REM ============================================================
REM Legend Open Quest — Reference Asset Downloader
REM Run this script once from C:\dev\legend-open-quest\reference\
REM to populate all reference files that require network access.
REM ============================================================

echo Downloading walkthrough HTML...
curl "https://www.zeldadungeon.net/the-legend-of-zelda-walkthrough/" -o walkthrough.html

echo Downloading dungeon maps...
curl "https://www.zeldadungeon.net/Zelda01/Walkthrough/02/Eagle-Map.png" -o dungeon1_map.png
curl "https://www.zeldadungeon.net/Zelda01/Maps/overworld.png" -o overworld_map.png

echo Downloading sprites...
if not exist sprites mkdir sprites

curl "http://www.videogamesprites.net/Zelda1/Link/Link-Forward.gif"       -o sprites\link_forward.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Octorok-Red.gif"     -o sprites\octorok_red.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Tektite-Red.gif"     -o sprites\tektite_red.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Lynel-Red.gif"       -o sprites\lynel_red.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Moblin-Red.gif"      -o sprites\moblin_red.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Leever-Green.gif"    -o sprites\leever_green.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Peahat.gif"          -o sprites\peahat.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Zola.gif"            -o sprites\zola.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Keese.gif"           -o sprites\keese.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Stalfos.gif"         -o sprites\stalfos.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Darknut-Red.gif"     -o sprites\darknut_red.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Wizzrobe-Red.gif"    -o sprites\wizzrobe_red.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Wallmaster.gif"      -o sprites\wallmaster.gif
curl "http://www.videogamesprites.net/Zelda1/Enemies/Aquamentus.gif"      -o sprites\aquamentus.gif
curl "http://www.videogamesprites.net/Zelda1/Items/Sword.gif"             -o sprites\sword.gif
curl "http://www.videogamesprites.net/Zelda1/Items/Boomerang.gif"         -o sprites\boomerang.gif
curl "http://www.videogamesprites.net/Zelda1/Items/Bomb.gif"              -o sprites\bomb.gif
curl "http://www.videogamesprites.net/Zelda1/Items/Candle-Blue.gif"       -o sprites\candle_blue.gif
curl "http://www.videogamesprites.net/Zelda1/Items/Heart.gif"             -o sprites\heart.gif
curl "http://www.videogamesprites.net/Zelda1/Items/Rupee-Blue.gif"        -o sprites\rupee_blue.gif
curl "http://www.videogamesprites.net/Zelda1/Items/Triforce-Piece.gif"    -o sprites\triforce_piece.gif

echo.
echo Done! Check reference\ for downloaded files.
echo If any curl commands failed, re-run or download manually.
pause
