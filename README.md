# Dagens dashboard

En personlig startsida med det jag vill se varje dag: väder i Nol (yr.no), avvikande väder den kommande veckan, valutakurser, Ukraina-läget, namnsdag, lyssnarsiffror för somethinglow, nästa F1-, WEC- och GT World Challenge Europe-helg samt månen och kommande förmörkelser.

**Live:** https://itggot-emil-willbas.github.io/dashboard/

## Hur det fungerar

- `scripts/fetch_data.py` hämtar data från alla källor och skriver `site/data.json`. Om en källa inte svarar används föregående publicerade värde.
- GitHub Actions (`.github/workflows/deploy.yml`) kör skriptet var 30:e minut och publicerar `site/` på GitHub Pages. Inga commits görs vid uppdateringarna.
- Månfaser och förmörkelser räknas ut direkt i webbläsaren med [Astronomy Engine](https://github.com/cosinekitty/astronomy).
- Spotify-historiken (månadslyssnare per dag) byggs upp genom att varje körning läser föregående `data.json` från den publicerade sidan.

## Källor

| Del | Källa |
| --- | --- |
| Väder | MET Norway Locationforecast (samma data som yr.no) |
| Valuta | ECB via api.frankfurter.dev |
| Ukraina | russianwarship.rip (Ukrainas generalstab) |
| Namnsdag | sholiday.faboul.se |
| Musik | Spotifys publika artistsida (månadslyssnare), Deezer API, valfritt Last.fm |
| F1 | Jolpica (Ergast-ersättaren) |
| GT World Challenge Europe | gt-world-challenge-europe.com/calendar |
| WEC | Handredigerad kalender i `site/static.json` (inget öppet API) |

## Anpassa

- `config.json`: plats, yr-länk och artist-ID:n för Spotify/Deezer.
- `site/static.json`: WEC-kalendern. Uppdatera när nästa säsong publiceras. Du kan lägga till `sessions` med tider (UTC) för ett lopp.
- Last.fm (valfritt): lägg in en API-nyckel som repo-secret `LASTFM_API_KEY`.

## Köra lokalt

```bash
python3 scripts/fetch_data.py
python3 -m http.server 8765 --directory site
```
