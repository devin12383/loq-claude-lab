# Reference Audio Inventory

Source album: [The Legend of Zelda (NES) — KH Insider](https://downloads.khinsider.com/game-soundtracks/album/the-legend-of-zelda-nes)

These files are reference-only (NOT runtime-integrated). Sprint 18 Stream 13.

## DOWNLOADED

| Filename | Source Track | Source URL | Size (bytes) |
|---|---|---|---|
| title_theme.mp3 | 01. Title Screen | https://downloads.khinsider.com/game-soundtracks/album/the-legend-of-zelda-nes/01.%2520Title%2520Screen.mp3 | 3,335,134 |
| overworld_theme.mp3 | 02. Overworld of Hyrule | https://downloads.khinsider.com/game-soundtracks/album/the-legend-of-zelda-nes/02.%2520Overworld%2520of%2520Hyrule.mp3 | 1,448,331 |
| dungeon_theme.mp3 | 03. Dungeon Theme | https://downloads.khinsider.com/game-soundtracks/album/the-legend-of-zelda-nes/03.%2520Dungeon%2520Theme.mp3 | 818,116 |
| triforce_fanfare.mp3 | 09. Triforce Shard Collected | https://downloads.khinsider.com/game-soundtracks/album/the-legend-of-zelda-nes/09.%2520Triforce%2520Shard%2520Collected.mp3 | 147,112 |
| death_music.mp3 | 10. Link Dies | https://downloads.khinsider.com/game-soundtracks/album/the-legend-of-zelda-nes/10.%2520Link%2520Dies.mp3 | 53,387 |
| game_over.mp3 | 11 Game Over | https://downloads.khinsider.com/game-soundtracks/album/the-legend-of-zelda-nes/11%2520Game%2520Over.mp3 | 738,499 |
| boss_theme.mp3 | 12. Death Mountain Dungeon | https://downloads.khinsider.com/game-soundtracks/album/the-legend-of-zelda-nes/12.%2520Death%2520Mountain%2520Dungeon.mp3 | 1,059,835 |

All seven files verified: first 4 bytes = `49 44 33 04` ("ID3" tag) and size > 50KB.

Notes:
- `boss_theme.mp3` is mapped from "Death Mountain Dungeon" (the final/Ganon dungeon track) as the closest dedicated boss-area music; the album does not have an isolated "Boss" track.

## NOT FOUND

The album is a music rip and does not contain isolated SFX or every requested cue. The following curated targets are not present:

Music:
- Item received fanfare — track 04 "Small Item Get" exists but the rip is only 26KB (fails the >50KB verification gate) and was discarded; logged below under FAILED.

SFX (none of these exist on this album — it is music-only):
- Sword swing
- Sword beam
- Bomb explode
- Rupee pickup
- Heart pickup
- Item / key pickup
- Low-health beep
- Door unlock
- Stairs / warp
- Enemy hit
- Enemy death
- Boss hit
- Boss death
- Player damaged
- Secret discovered

Per sprint constraints, no SFX were sourced from other albums.

## FAILED

| Filename (intended) | Source Track | Source URL | Reason |
|---|---|---|---|
| item_received_fanfare.mp3 | 04. Small Item Get | https://downloads.khinsider.com/game-soundtracks/album/the-legend-of-zelda-nes/04.%2520Small%2520Item%2520Get.mp3 | Downloaded successfully (HTTP 200, valid ID3 header) but file is only 25,967 bytes (~3 sec clip) which fails the >50KB verification gate. File deleted per sprint rules. |
