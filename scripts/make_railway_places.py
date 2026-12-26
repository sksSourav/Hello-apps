"""Choose the stations that get a forecast: the busiest ones, more than 40 km apart. Writes railway_places.json.

Usage: python3 scripts/make_railway_places.py railways.db   (from scripts/build_db.py in the Hello-SKS-Apps repo)
"""
import json
import math
import os
import sqlite3
import sys

APART = 40


def km(a, b):
    return 111.2 * math.hypot(a[1] - b[1], (a[2] - b[2]) * math.cos(math.radians((a[1] + b[1]) / 2)))


rows = sqlite3.connect(sys.argv[1]).execute(
    "SELECT code, lat, lon FROM stations WHERE lat IS NOT NULL AND NOT estimated ORDER BY train_count DESC, code").fetchall()
places = []
for row in rows:
    if all(km(row, other) > APART for other in places):
        places.append((row[0], round(row[1], 3), round(row[2], 3)))
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "railway_places.json"), "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join(json.dumps(p) for p in places) + "\n]\n")
print(len(places), "stations")
