"""Hello Railways: backup weather for the map and station forecasts, as two small JSON files.

Usage: python3 scripts/railway_weather.py OUT_FOLDER [PREVIOUS_FOLDER]
  railways-gfs.json  temperature, rain and wind on the map's 2 degree grid, from NOAA's GFS model (public domain)
  railways-met.json  daily forecasts for the stations in railway_places.json, from MET Norway (CC BY 4.0)
A source that fails keeps its file from PREVIOUS_FOLDER. No keys needed; the GFS file needs numpy and eccodes.
MET Norway doesn't want browsers and phone apps to call it directly, so this job asks for them, at most every 5 hours.
"""
import concurrent.futures
import datetime
import email.utils
import json
import os
import shutil
import sys
import threading
import time
import urllib.error
import urllib.request

from hello_space import BUCKET, get, get_bytes

HERE = os.path.dirname(os.path.abspath(__file__))
SOUTH, NORTH, WEST, EAST, STEP = 6, 38, 66, 100, 2  # the same grid as WG in the map's page
HOURS = 18  # how far ahead the backup reaches, so that it still works when this job misses some runs
LAYERS = {("TMP", "2 m above ground"): "T", ("PRATE", "surface"): "R", ("UGRD", "10 m above ground"): "U", ("VGRD", "10 m above ground"): "V"}
MET = "https://api.met.no/weatherapi/locationforecast/2.0/compact"
# MET Norway's terms ask for a name and a way to reach the site
AGENT = "HelloRailways/1.0 https://skssourav.github.io/Hello-apps/"
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))


def layers(address):
    """The four layers of one GFS file, south to north and west to east: C, mm/h and m/s."""
    import eccodes

    lines = [line.split(":") for line in get(address + ".idx").splitlines() if line]
    out = {}
    for i, line in enumerate(lines):
        name = LAYERS.get((line[3], line[4]))
        if not name or " ave " in line[5]:  # rain is there twice: for that moment and as an average
            continue
        end = int(lines[i + 1][1]) - 1 if i + 1 < len(lines) else ""
        message = eccodes.codes_new_from_message(get_bytes(address, (line[1], end)))
        try:
            shape = [eccodes.codes_get(message, key) for key in ("Ni", "Nj", "latitudeOfFirstGridPointInDegrees", "longitudeOfFirstGridPointInDegrees")]
            if shape != [360, 181, 90, 0]:
                raise ValueError(f"unexpected grid {shape}")
            grid = eccodes.codes_get_values(message).reshape(181, 360)
        finally:
            eccodes.codes_release(message)
        cut = [float(grid[90 - lat][lon]) for lat in range(SOUTH, NORTH + 1, STEP) for lon in range(WEST, EAST + 1, STEP)]
        out[name] = [round(v - 273.15, 1) if name == "T" else round(v * 3600, 2) if name == "R" else round(v, 1) for v in cut]
    if len(out) != len(LAYERS):
        raise ValueError(f"layers missing in {address}")
    if not (all(-60 < v < 60 for v in out["T"]) and all(0 <= v < 500 for v in out["R"]) and all(abs(v) < 120 for v in out["U"] + out["V"])):
        raise ValueError(f"impossible values in {address}")
    return out


def gfs():
    now = time.time()
    problem = None
    for back in range(4):  # the newest run is published some hours late, so step back until a whole one is there
        run = (int(now) // 21600 - back) * 21600
        first = int(now - run) // 10800 * 3
        day, hour = time.strftime("%Y%m%d %H", time.gmtime(run)).split()
        try:
            steps = [{"for": (run + ahead * 3600) * 1000, **layers(f"{BUCKET}/gfs.{day}/{hour}/atmos/gfs.t{hour}z.pgrb2.1p00.f{ahead:03}")}
                     for ahead in range(first, first + HOURS + 1, 3)]
        except OSError as error:
            problem = error
            continue
        return {"at": int(now * 1000), "run": run * 1000, "grid": [SOUTH, NORTH, WEST, EAST, STEP], "steps": steps}
    raise ValueError(f"no model run found: {problem}")


def days(series):
    """MET Norway's time steps as one row per day in India: [date, symbol, high C, low C, rain mm, strongest wind km/h]."""
    out = {}
    for i, step in enumerate(series):
        data = step["data"]
        at = datetime.datetime.fromisoformat(step["time"].replace("Z", "+00:00"))
        local = at.astimezone(IST)
        day = out.setdefault(local.date().isoformat(), {"temp": [], "wind": [], "rain": 0, "symbols": [], "hours": 0})
        now = data["instant"]["details"]
        day["temp"].append(now["air_temperature"])
        day["wind"].append(now["wind_speed"])
        if i + 1 == len(series):
            break
        # the steps are 1 hour apart at first and 6 hours later on; take the period that reaches to the next step
        gap = (datetime.datetime.fromisoformat(series[i + 1]["time"].replace("Z", "+00:00")) - at).total_seconds() / 3600
        ahead = data.get("next_1_hours" if gap <= 1 else "next_6_hours")
        if ahead:
            day["rain"] += ahead["details"].get("precipitation_amount", 0)
            day["hours"] += gap
        view = data.get("next_6_hours") or data.get("next_1_hours")
        if view:
            day["symbols"].append((abs(local.hour + local.minute / 60 - 11.5), view["summary"]["symbol_code"].split("_")[0]))
    # the last day is cut off, so its high and low would be wrong
    rows = [[date, min(d["symbols"])[1], round(max(d["temp"])), round(min(d["temp"])), round(d["rain"], 1), round(max(d["wind"]) * 3.6)]
            for n, (date, d) in enumerate(out.items()) if d["symbols"] and (n == 0 or d["hours"] >= 18)]
    return rows


def met(old):
    """Forecasts per station code: [last-modified as sent, lat, lon, days]."""
    if time.time() * 1000 - old.get("at", 0) < 5 * 3600e3:
        return None
    with open(os.path.join(HERE, "railway_places.json"), encoding="utf-8") as f:
        places = json.load(f)
    before = old.get("places", {})
    problems = []
    refused = threading.Event()

    def ask(place):
        """One station's forecast, as (row, whether MET Norway answered). Keeps the old row when it can't be read."""
        code, lat, lon = place
        kept = before.get(code)
        if refused.is_set() or len(problems) > 20:
            return kept, False
        headers = {"User-Agent": AGENT}
        if kept:
            headers["If-Modified-Since"] = email.utils.formatdate(kept[0], usegmt=True)
        try:
            with urllib.request.urlopen(urllib.request.Request(f"{MET}?lat={lat}&lon={lon}", headers=headers), timeout=30) as answer:
                sent = answer.headers["Last-Modified"]
                changed = email.utils.parsedate_to_datetime(sent).timestamp() if sent else time.time()
                return [int(changed), lat, lon, days(json.load(answer)["properties"]["timeseries"])], True
        except (OSError, ValueError, KeyError) as error:
            status = getattr(error, "code", 0)
            if status == 304:
                return kept, True
            if status in (403, 429):  # refused or too fast: stop asking
                refused.set()
            problems.append(error)
            return kept, False
        finally:
            time.sleep(0.3)

    # four at a time stays below 14 requests a second; MET Norway allows 20
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        answers = list(pool.map(ask, places))
    out = {place[0]: row for place, (row, _) in zip(places, answers) if row}
    fresh = sum(answered for _, answered in answers)
    if fresh < len(places) * 0.8:
        raise ValueError(f"only {fresh} of {len(places)} forecasts: {problems[:1]}")
    return {"at": int(time.time() * 1000), "places": out}


def main():
    folder = sys.argv[1]
    previous = sys.argv[2] if len(sys.argv) > 2 else ""
    for name, read in {"railways-gfs.json": lambda old: gfs(), "railways-met.json": met}.items():
        before, target = os.path.join(previous, name), os.path.join(folder, name)
        try:
            with open(before, encoding="utf-8") as f:
                old = json.load(f)
        except (OSError, ValueError):
            old = {}
        try:
            data = read(old)
        except Exception as error:  # one broken source must not stop the other
            print(f"::warning::Hello Railways: {name} not refreshed: {error}")
            data = None
        if data:
            with open(target, "w", encoding="utf-8") as f:
                json.dump(data, f, separators=(",", ":"))
            print(name, "ok")
        elif old:
            shutil.copy(before, target)
            print(name, "kept")


if __name__ == "__main__":
    main()
