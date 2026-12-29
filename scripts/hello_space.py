"""Hello Space: copy the sources that a browser can't read itself into one small JSON file.

Usage: python3 scripts/hello_space.py OUT.json [PREVIOUS.json]
A source that fails keeps its values from PREVIOUS, with their old time, so the page can say how old they are.
No keys and no accounts needed. The page reads the result from the hello-space-data branch.
The wind and wave maps need numpy and eccodes; without them only those maps keep their old values.
"""
import base64
import json
import re
import sys
import time
import urllib.request

AGENT = "HelloSpace/1.0 (scheduled copy)"


def get_bytes(url, part=None):
    headers = {"User-Agent": AGENT}
    if part:
        headers["Range"] = f"bytes={part[0]}-{part[1]}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60) as answer:
        return answer.read()


def get(url):
    return get_bytes(url).decode("utf-8", "replace")


def number(text):
    return None if text == "MM" else float(text)


def waves():
    """NOAA buoys that report a wave height: [lat, lon, metres, station, period in s, direction the waves come from, water in C]."""
    out = []
    for line in get("https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt").splitlines():
        f = line.split()
        if line.startswith("#") or len(f) < 12 or f[11] == "MM":
            continue
        out.append([float(f[1]), float(f[2]), float(f[11]), f[0], number(f[12]), number(f[14]), number(f[18])])
    if not out:
        raise ValueError("no wave heights")
    return {"buoys": out}


BUCKET = "https://noaa-gfs-bdp-pds.s3.amazonaws.com"
STEP = 3  # degrees between the points that the page gets


def fields(address, wanted):
    """Read some layers of a NOAA GRIB2 file, asking only for their bytes, as {name: grid with a point every STEP degrees}."""
    import eccodes
    import numpy

    lines = [line.split(":") for line in get(address + ".idx").splitlines() if line]
    out = {}
    for i, line in enumerate(lines):
        if (line[3], line[4]) not in wanted:
            continue
        end = int(lines[i + 1][1]) - 1 if i + 1 < len(lines) else ""
        message = eccodes.codes_new_from_message(get_bytes(address, (line[1], end)))
        try:
            eccodes.codes_set(message, "missingValue", 9999)
            wide, high = eccodes.codes_get(message, "Ni"), eccodes.codes_get(message, "Nj")
            first = [eccodes.codes_get(message, "latitudeOfFirstGridPointInDegrees"), eccodes.codes_get(message, "longitudeOfFirstGridPointInDegrees")]
            grid = eccodes.codes_get_values(message).reshape(high, wide)
        finally:
            eccodes.codes_release(message)
        if first != [90, 0] or wide % 360 or high != wide // 2 + 1:
            raise ValueError(f"unexpected grid {wide} x {high} from {first}")
        skip = wide * STEP // 360
        out[line[3]] = numpy.where(grid[::skip, ::skip] == 9999, numpy.nan, grid[::skip, ::skip])
    if len(out) != len(wanted):
        raise ValueError(f"layers missing in {address}")
    return out


def packed(grid, scale, kind):
    """Bytes in base64: value times scale. In a uint8 grid 255 means no value (land or ice)."""
    import numpy

    low, top = (-127, 127) if kind == "int8" else (0, 254)
    whole = numpy.clip(numpy.round(numpy.nan_to_num(grid * scale, nan=255 if kind == "uint8" else 0)), low, top)
    if kind == "uint8":
        whole = numpy.where(numpy.isnan(grid), 255, whole)
    return base64.b64encode(whole.astype(kind).tobytes()).decode()


def maps():
    """Wind 10 m up and sea waves for about now, from NOAA's GFS and wave models (public domain).

    Rows run from 90 N to 90 S, columns from 0 to 357 E. u and v: 0.5 m/s steps. high: 0.1 m steps. from: 1.5 degree steps.
    """
    now = time.time()
    problem = None
    for back in range(4):  # the newest run is published some hours late, so step back until one is there
        run = (int(now) // 21600 - back) * 21600
        ahead = int(now - run) // 10800 * 3
        day, hour = time.strftime("%Y%m%d %H", time.gmtime(run)).split()
        start = f"{BUCKET}/gfs.{day}/{hour}"
        try:
            air = fields(f"{start}/atmos/gfs.t{hour}z.pgrb2.1p00.f{ahead:03}", {("UGRD", "10 m above ground"), ("VGRD", "10 m above ground")})
            sea = fields(f"{start}/wave/gridded/gfswave.t{hour}z.global.0p25.f{ahead:03}.grib2", {("HTSGW", "surface"), ("DIRPW", "surface")})
        except OSError as error:
            problem = error
            continue
        return {"for": (run + ahead * 3600) * 1000, "step": STEP, "u": packed(air["UGRD"], 2, "int8"), "v": packed(air["VGRD"], 2, "int8"),
                "high": packed(sea["HTSGW"], 10, "uint8"), "from": packed(sea["DIRPW"], 1 / 1.5, "uint8")}
    raise ValueError(f"no model run found: {problem}")


def stations():
    """SatNOGS ground stations that are online, to 0.1 degree (about 10 km)."""
    rows = json.loads(get("https://network.satnogs.org/api/stations/?format=json"))
    out = [[round(s["lat"], 1), round(s["lng"], 1), s["name"]] for s in rows
           if s["status"] == "Online" and s["lat"] is not None and s["lng"] is not None]
    if not out:
        raise ValueError("no stations online")
    return {"online": out}


def fires():
    """Hot spots that NASA's MODIS satellites saw in the last 24 hours, joined per 1 degree square: [lat, lon, spots, megawatts]."""
    lines = get("https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv").splitlines()
    names = lines[0].split(",")
    lat, lon, power = (names.index(name) for name in ("latitude", "longitude", "frp"))
    squares = {}
    for line in lines[1:]:
        f = line.split(",")
        y, x, mw = float(f[lat]), float(f[lon]), float(f[power])
        square = squares.setdefault((y // 1, x // 1), [0, 0, 0, 0])
        for i, more in enumerate((y, x, 1, mw)):
            square[i] += more
    if not squares:
        raise ValueError("no hot spots")
    out = [[round(y / n, 2), round(x / n, 2), n, round(mw)] for y, x, n, mw in squares.values()]
    return {"total": len(lines) - 1, "places": sorted(out, key=lambda place: -place[3])[:400]}


def signed(value, side):
    return -float(value) if side in ("S", "W") else float(value)


def fireballs():
    """Meteors that US government sensors saw explode in the last 2 years (NASA/JPL): [lat, lon, date, kilotons, km up]."""
    d = json.loads(get("https://ssd-api.jpl.nasa.gov/fireball.api?limit=60&req-loc=true"))
    rows = [dict(zip(d["fields"], row)) for row in d["data"]]
    out = [[signed(f["lat"], f["lat-dir"]), signed(f["lon"], f["lon-dir"]), f["date"], float(f["impact-e"]), number(f["alt"] or "MM")] for f in rows]
    if not out:
        raise ValueError("no fireballs")
    return {"seen": out}


def asteroids():
    """Asteroids that pass within 10 times the Moon's distance in the next 14 days (NASA/JPL): [name, when, moon distances, km/s]."""
    d = json.loads(get("https://ssd-api.jpl.nasa.gov/cad.api?dist-max=10LD&date-min=now&date-max=%2B14&sort=date"))
    rows = [dict(zip(d["fields"], row)) for row in d.get("data", [])]
    return {"coming": [[a["des"], a["cd"], round(float(a["dist"]) * 389.17, 1), round(float(a["v_rel"]), 1)] for a in rows]}


def dust():
    """Fine dust (PM2.5, ug/m3) from Sensor.Community's outdoor sensors: the middle value per 2 degree square: [lat, lon, dust, sensors]."""
    squares = {}
    for row in json.loads(get("https://data.sensor.community/static/v2/data.dust.min.json")):
        place = row["location"]
        values = [float(v["value"]) for v in row["sensordatavalues"] if v["value_type"] == "P2"]
        if place["indoor"] or not values or not 0 < values[0] < 900:
            continue
        y, x = float(place["latitude"]), float(place["longitude"])
        squares.setdefault((y // 2, x // 2), []).append((y, x, values[0]))
    out = []
    for group in squares.values():
        middle = sorted(group, key=lambda one: one[2])[len(group) // 2]
        out.append([round(sum(one[0] for one in group) / len(group), 1), round(sum(one[1] for one in group) / len(group), 1), round(middle[2], 1), len(group)])
    if not out:
        raise ValueError("no dust sensors")
    return {"places": out}


def floods():
    """Flood warnings in force in England (Environment Agency): [lat, lon, area, level]. 1 is severe, 3 is an alert."""
    root = "https://environment.data.gov.uk/flood-monitoring/id/"
    out = []
    for item in json.loads(get(root + "floods"))["items"]:
        if item["severityLevel"] > 3 or len(out) >= 80:
            continue
        area = json.loads(get(root + "floodAreas/" + item["floodAreaID"]))["items"]
        out.append([round(area["lat"], 2), round(area["long"], 2), item["description"], item["severityLevel"]])
        time.sleep(0.2)
    return {"areas": out}


def flights():
    """Weather warnings for aircraft (international SIGMETs) in force: [lat, lon, kind, region, top in feet, end in seconds]."""
    out = {}
    for w in json.loads(get("https://aviationweather.gov/api/data/isigmet?format=json")):
        area = [(float(c["lat"]), float(c["lon"])) for c in w.get("coords") or [] if isinstance(c, dict)]
        if not area or w["validTimeTo"] < time.time():
            continue
        first = area[0][1]
        lon = sum((x - first + 540) % 360 - 180 for _, x in area) / len(area) + first
        key = (w["firId"], w["hazard"], w.get("seriesId"))
        out[key] = [round(sum(y for y, _ in area) / len(area), 1), round((lon + 540) % 360 - 180, 1), w["hazard"],
                    re.sub(r"^[A-Z]{4} ", "", w["firName"]).title(), w.get("top"), w["validTimeTo"]]
    return {"areas": list(out.values())}


def homes():
    """Outdoor temperature at volunteers' weather stations (openSenseMap), one per half-degree square: [lat, lon, °C]."""
    now = time.time()
    stamp = lambda t: time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(t))
    seen = {}
    for name in ("Temperatur", "Temperature"):  # most stations use the German word
        url = ("https://api.opensensemap.org/boxes/data?bbox=-180,-90,180,90&exposure=outdoor&format=json&columns=lat,lon,value"
               f"&phenomenon={name}&from-date={stamp(now - 900)}&to-date={stamp(now)}")
        for m in json.loads(get(url)):
            if m["value"] and -60 < m["value"] < 55:  # a broken sensor often says exactly 0
                square = (m["lat"] // 0.5, m["lon"] // 0.5)
                seen.setdefault(square, {})[(m["lat"], m["lon"])] = m["value"]
    out = []
    for stations in seen.values():
        ranked = sorted(stations.items(), key=lambda x: x[1])
        (lat, lon), value = ranked[len(ranked) // 2]
        out.append([round(lat, 2), round(lon, 2), round(value, 1), len(ranked)])
    return {"boxes": out}


def cameras():
    """Public cameras: USGS volcano cameras with a picture from the last day, and the buoys that have a camera."""
    day = time.time() - 86400
    cams = json.loads(get("https://volcview.wr.usgs.gov/ashcam-api/webcamApi/webcams"))["webcams"]
    volcano = [[round(c["latitude"], 3), round(c["longitude"], 3), c["webcamName"], c["webcamCode"]]
               for c in cams if c["faaInd"] == "N" and (c.get("lastImageTimestamp") or 0) > day]
    sea = [[c["lat"], c["lng"], c["name"].strip(), c["id"], c["img"]]
           for c in json.loads(get("https://www.ndbc.noaa.gov/buoycams.php")) if c["img"]]
    return {"volcano": volcano, "sea": sea}


def alerts():
    """The newest NASA GCN circulars, and the sky position of the newest one that gives it in degrees."""
    ids = list(dict.fromkeys(re.findall(r'href="/circulars/(\d+)"', get("https://gcn.nasa.gov/circulars"))))[:12]
    out = []
    for number in ids:
        c = json.loads(get(f"https://gcn.nasa.gov/circulars/{number}.json"))
        item = {"id": c["circularId"], "title": c["subject"], "at": c["createdOn"]}
        m = re.search(r"\bRA\b[^=:\d]{0,20}[=:]\s*(\d+\.\d+)\s*(?:deg\w*)?\s*[,;]?\s*Dec\b[^=:\d]{0,20}[=:]\s*([+-]?\d+\.\d+)", c["body"])
        if m and float(m[1]) < 360 and abs(float(m[2])) <= 90:
            item["sky"] = [float(m[1]), float(m[2])]
        out.append(item)
        if "sky" in item:
            break
        time.sleep(1)
    if not out:
        raise ValueError("no circulars")
    return {"circulars": out}


def main():
    try:
        with open(sys.argv[2], encoding="utf-8") as f:
            data = json.load(f)
    except (IndexError, OSError, ValueError):
        data = {}
    fresh = 0
    for name, read in {"ndbc": waves, "satnogs": stations, "gcn": alerts, "gfs": maps, "firms": fires, "fireball": fireballs, "asteroid": asteroids, "dust": dust, "ukflood": floods, "flight": flights, "homes": homes, "cams": cameras}.items():
        try:
            data[name] = {"at": int(time.time() * 1000), **read()}
            fresh += 1
            print(name, "ok")
        except Exception as error:  # one broken source must not stop the others
            print(f"::warning::Hello Space: {name} not refreshed: {error}")
    if not fresh:
        sys.exit("no source could be read")
    with open(sys.argv[1], "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
