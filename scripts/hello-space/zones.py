"""Makes zones.json: the place of the main city of every time zone, from the public domain tz database."""
import json, os, re
Z = "/usr/share/zoneinfo/"
deg = lambda s: round((-1 if s[0] == "-" else 1) * (int(s[1:-2]) + int(s[-2:]) / 60 if len(s) < 7 else int(s[1:-4]) + int(s[-4:-2]) / 60), 1)
out = {}
for line in open(Z + "zone.tab"):
    if line[0] != "#":
        place, name = line.split("\t")[1:3]
        out[name.strip()] = [deg(x) for x in re.findall(r"[+-]\d+", place)]
links = dict(reversed(line.split()[1:3]) for line in open(Z + "tzdata.zi") if line.startswith("L "))
for old, new in links.items():  # older names that browsers still use
    if "/" in old and not old.startswith("Etc") and old not in out and new in out:
        out[old] = out[new]
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "zones.json"), "w"), separators=(",", ":"))
print(len(out))
