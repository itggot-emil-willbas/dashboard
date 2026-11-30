#!/usr/bin/env python3
"""Hämtar all data till dashboarden och skriver site/data.json.

Körs av GitHub Actions (se .github/workflows/deploy.yml) men går också att
köra lokalt:  python3 scripts/fetch_data.py

Varje källa hämtas för sig; om en källa fallerar behålls föregående värde
(från den publicerade sidan) så att dashboarden aldrig blir tom.
"""
import datetime as dt
import html
import json
import os
import re
import sys
import traceback
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = json.load(open(os.path.join(ROOT, "config.json"), encoding="utf-8"))
OUT = os.path.join(ROOT, "site", "data.json")

UA = "personal-dashboard/1.0 (+https://github.com/itggot-emil-willbas/dashboard)"
BROWSER_UA = "Mozilla/5.0 (compatible; personal-dashboard/1.0)"


def get(url, ua=UA, as_json=True, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept-Language": "en"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        body = r.read().decode("utf-8", errors="replace")
    return json.loads(body) if as_json else body


def today():
    return dt.datetime.now(dt.timezone.utc).date()


# ---------------------------------------------------------------- väder
def fetch_weather():
    loc = CONFIG["location"]
    d = get(
        "https://api.met.no/weatherapi/locationforecast/2.0/complete"
        f"?lat={loc['lat']:.4f}&lon={loc['lon']:.4f}"
    )
    series = []
    for ts in d["properties"]["timeseries"]:
        inst = ts["data"]["instant"]["details"]
        nxt = ts["data"].get("next_1_hours") or ts["data"].get("next_6_hours") or {}
        hours = 1 if "next_1_hours" in ts["data"] else 6
        nd = nxt.get("details", {})
        series.append({
            "t": ts["time"],
            "temp": inst.get("air_temperature"),
            "wind": inst.get("wind_speed"),
            "gust": inst.get("wind_speed_of_gust"),
            "dir": inst.get("wind_from_direction"),
            "hum": inst.get("relative_humidity"),
            "precip": nd.get("precipitation_amount"),
            "pprob": nd.get("probability_of_precipitation"),
            "thunder": nd.get("probability_of_thunder"),
            "sym": nxt.get("summary", {}).get("symbol_code"),
            "h": hours,
        })
    return {"updated": d["properties"]["meta"]["updated_at"], "series": series}


# ---------------------------------------------------------------- valuta
def fetch_fx():
    start = (today() - dt.timedelta(days=45)).isoformat()
    hist = {}
    for cur in ("EUR", "USD", "NOK"):
        d = get(f"https://api.frankfurter.dev/v1/{start}..?base={cur}&symbols=SEK")
        for day, rates in d["rates"].items():
            hist.setdefault(day, {})[cur] = rates["SEK"]
    days = sorted(hist)
    return {"latest_date": days[-1], "history": [{"d": k, **hist[k]} for k in days]}


# ---------------------------------------------------------------- ukraina
def fetch_ukraine():
    d = get("https://russianwarship.rip/api/v2/statistics/latest")["data"]
    return {k: d.get(k) for k in ("date", "day", "resource", "stats", "increase")}


# ---------------------------------------------------------------- namnsdagar
def fetch_namedays():
    out = {}
    start = today() - dt.timedelta(days=1)
    end = start + dt.timedelta(days=9)
    years = {start.year, end.year}
    for y in years:
        d = get(f"https://sholiday.faboul.se/dagar/v2.1/{y}")
        for day in d["dagar"]:
            if start.isoformat() <= day["datum"] <= end.isoformat():
                out[day["datum"]] = {
                    "names": day.get("namnsdag", []),
                    "flag": day.get("flaggdag", ""),
                    "holiday": day.get("helgdag", ""),
                    "red": day.get("röd dag") == "Ja",
                    "week": day.get("vecka"),
                }
    return out


# ---------------------------------------------------------------- musik
def fetch_music(prev):
    m = CONFIG["music"]
    out = {"name": m["name"]}

    sid = m.get("spotify_artist_id")
    if sid:
        page = get(f"https://open.spotify.com/artist/{sid}", ua=BROWSER_UA, as_json=False)
        meta = re.search(r'<meta property="og:description" content="([^"]*)"', page)
        listeners = None
        if meta:
            mm = re.search(r"([\d.,]+)\s*([KMB]?)\s+monthly listeners", html.unescape(meta.group(1)))
            if mm:
                n = float(mm.group(1).replace(",", ""))
                listeners = int(round(n * {"": 1, "K": 1e3, "M": 1e6, "B": 1e9}[mm.group(2)]))
        out["spotify"] = {"monthly_listeners": listeners, "url": f"https://open.spotify.com/artist/{sid}"}

        # Bygg en historik (en punkt per dag) genom att föra vidare föregående körnings data.
        hist = [h for h in (prev.get("music", {}).get("history") or []) if isinstance(h, dict)]
        if listeners is not None:
            day = today().isoformat()
            hist = [h for h in hist if h.get("d") != day] + [{"d": day, "spotify": listeners}]
        out["history"] = hist[-120:]

    did = m.get("deezer_artist_id")
    if did:
        a = get(f"https://api.deezer.com/artist/{did}")
        top = get(f"https://api.deezer.com/artist/{did}/top?limit=5")
        out["deezer"] = {
            "fans": a.get("nb_fan"),
            "albums": a.get("nb_album"),
            "url": a.get("link"),
            "picture": a.get("picture_big"),
            "top": [{"title": t["title"], "rank": t.get("rank"), "preview": t.get("preview")} for t in top.get("data", [])],
        }

    key = os.environ.get("LASTFM_API_KEY")
    if key:
        d = get(
            "https://ws.audioscrobbler.com/2.0/?method=artist.getinfo&format=json"
            f"&artist={urllib.parse.quote(m['name'])}&api_key={key}"
        )
        st = d.get("artist", {}).get("stats", {})
        out["lastfm"] = {"listeners": int(st.get("listeners", 0)), "playcount": int(st.get("playcount", 0)),
                         "url": d.get("artist", {}).get("url")}
    return out


# ---------------------------------------------------------------- F1
def fetch_f1():
    races = []
    y = today().year
    for season in (y, y + 1):
        try:
            d = get(f"https://api.jolpi.ca/ergast/f1/{season}.json?limit=40")
        except Exception:
            continue
        for r in d["MRData"]["RaceTable"]["Races"]:
            sessions = []
            names = [("FirstPractice", "Träning 1"), ("SecondPractice", "Träning 2"), ("ThirdPractice", "Träning 3"),
                     ("SprintQualifying", "Sprintkval"), ("Sprint", "Sprint"), ("Qualifying", "Kval")]
            for key, label in names:
                if key in r:
                    sessions.append({"name": label, "t": f"{r[key]['date']}T{r[key].get('time', '00:00:00Z')}"})
            sessions.append({"name": "Lopp", "t": f"{r['date']}T{r.get('time', '00:00:00Z')}", "main": True})
            sessions.sort(key=lambda s: s["t"])
            races.append({
                "season": r["season"], "round": r["round"], "name": r["raceName"],
                "circuit": r["Circuit"]["circuitName"],
                "locality": r["Circuit"]["Location"]["locality"], "country": r["Circuit"]["Location"]["country"],
                "url": r.get("url"), "sessions": sessions,
            })
    return {"races": races}


# ---------------------------------------------------------------- GT World Challenge Europe
MONTHS = {m: i for i, m in enumerate(["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"], 1)}


def fetch_gtwc():
    page = get("https://www.gt-world-challenge-europe.com/calendar", ua=BROWSER_UA, as_json=False)
    t = re.sub(r"<script.*?</script>|<style.*?</style>", " ", page, flags=re.S)
    t = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t)))
    pat = re.compile(
        r"(\d{2}) ([A-Z]{3}) (\d{4}) (\d{2}) ([A-Z]{3}) (\d{4}) (.+?) "
        r"(Round (\d+) (Endurance Cup|Sprint Cup)|Test Day) Event Info"
    )
    events = []
    for m in pat.finditer(t):
        d1 = dt.date(int(m.group(3)), MONTHS[m.group(2)], int(m.group(1)))
        d2 = dt.date(int(m.group(6)), MONTHS[m.group(5)], int(m.group(4)))
        place = m.group(7).strip()
        events.append({
            "start": d1.isoformat(), "end": d2.isoformat(), "name": place,
            "round": int(m.group(9)) if m.group(9) else None,
            "cup": m.group(10) or "Test",
        })
    if not events:
        raise RuntimeError("kunde inte tolka GTWC-kalendern")
    return {"events": events, "source": "https://www.gt-world-challenge-europe.com/calendar"}


# ---------------------------------------------------------------- main
def main():
    prev = {}
    try:
        prev = get(CONFIG["site_url"].rstrip("/") + "/data.json")
        print("Hämtade föregående data.json")
    except Exception as e:
        print("Ingen föregående data.json:", e)

    data = {"generated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
            "location": CONFIG["location"], "errors": {}}
    sources = {
        "weather": fetch_weather, "fx": fetch_fx, "ukraine": fetch_ukraine, "namedays": fetch_namedays,
        "music": lambda: fetch_music(prev), "f1": fetch_f1, "gtwc": fetch_gtwc,
    }
    for key, fn in sources.items():
        try:
            data[key] = fn()
            print(f"OK   {key}")
        except Exception as e:
            traceback.print_exc()
            data["errors"][key] = str(e)
            if key in prev:
                data[key] = prev[key]
            print(f"FEL  {key}: {e} (använder föregående värde)" if key in prev else f"FEL  {key}: {e}")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print("Skrev", OUT, os.path.getsize(OUT), "bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
