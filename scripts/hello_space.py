"""Hello Space: copy the sources that a browser can't read itself into one small JSON file.

Usage: python3 scripts/hello_space.py OUT.json [PREVIOUS.json]
A source that fails keeps its values from PREVIOUS, with their old time, so the page can say how old they are.
No keys and no accounts needed. The page reads the result from the hello-space-data branch.
"""
import json
import re
import sys
import time
import urllib.request

AGENT = "HelloSpace/1.0 (scheduled copy, every 2 hours)"


def get(url):
    request = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(request, timeout=60) as answer:
        return answer.read().decode("utf-8", "replace")


def waves():
    """NOAA buoys that report a wave height: [lat, lon, metres, station]."""
    out = []
    for line in get("https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt").splitlines():
        f = line.split()
        if line.startswith("#") or len(f) < 12 or f[11] == "MM":
            continue
        out.append([float(f[1]), float(f[2]), float(f[11]), f[0]])
    if not out:
        raise ValueError("no wave heights")
    return {"buoys": out}


def stations():
    """SatNOGS ground stations that are online, to 0.1 degree (about 10 km)."""
    rows = json.loads(get("https://network.satnogs.org/api/stations/?format=json"))
    out = [[round(s["lat"], 1), round(s["lng"], 1), s["name"]] for s in rows
           if s["status"] == "Online" and s["lat"] is not None and s["lng"] is not None]
    if not out:
        raise ValueError("no stations online")
    return {"online": out}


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
    for name, read in {"ndbc": waves, "satnogs": stations, "gcn": alerts}.items():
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
