#!/usr/bin/env python3
"""Builds Hello-Nsebse/data.json for the web edition of Hello Nsebse.

Browsers can't read the exchanges' bhavcopy files or Yahoo Finance (no CORS), so this runs on
GitHub Actions after the market closes and the page only draws the result. The maths is a line-by-line
port of the Android app (Bhav.java, History.java, Ta.java, Detail.java): no AI, no fitted model.

Standard library only. Usage: python3 scripts/nsebse.py [out.json]
"""
import bisect
import concurrent.futures as cf
import csv
import datetime as dt
import io
import json
import math
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile

IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
BROWSER = "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36"
COUNT, CHART_DAYS = 5, 30
ATR_N, SD_N, CALIB_DAYS, MIN_CALIB, TEST_DAYS, SIGNAL_DAYS = 14, 20, 250, 40, 120, 250
NSE_SHARES = {"EQ", "BE", "BZ", "SM", "ST", "SZ"}
BSE_DEBT = {"F", "G", "GC", "IF", "IT", "DT", "E"}
NAN = float("nan")


class Missing(Exception):
    """A clean 'not there' (holiday, weekend, unknown symbol)."""


def get(url, ua=BROWSER, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept": "*/*", "Accept-Language": "en-US,en;q=0.9"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        if e.code == 404:
            raise Missing("not found")
        raise


# ---------------- bhavcopy (Bhav.java) ----------------

def bhav_url(exch, d):
    ymd = d.strftime("%Y%m%d")
    if exch == "NSE":
        return f"https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_{ymd}_F_0000.csv.zip"
    return f"https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_{ymd}_F_0000.CSV"


_csv_cache = {}


def bhav_csv(exch, d):
    key = (exch, d)
    if key in _csv_cache:
        if isinstance(_csv_cache[key], Exception):
            raise _csv_cache[key]
        return _csv_cache[key]
    try:
        b = get(bhav_url(exch, d))
        if exch == "NSE":
            with zipfile.ZipFile(io.BytesIO(b)) as z:
                b = z.read(z.namelist()[0])
        if len(b) < 1000:
            raise Missing("too small")
    except Exception as e:
        _csv_cache[key] = e
        raise
    _csv_cache[key] = b
    return b


def num(s):
    try:
        return float(s) if s else 0.0
    except ValueError:
        return 0.0


def parse(raw, exch):
    rows, by = [], {}
    rd = csv.reader(io.StringIO(raw.decode("utf-8", "replace")))
    head = [h.strip() for h in next(rd, [])]
    ix = {h: i for i, h in enumerate(head)}
    c = lambda k: ix.get(k, -1)
    iSym, iName, iSer, iTp = c("TckrSymb"), c("FinInstrmNm"), c("SctySrs"), c("FinInstrmTp")
    iO, iH, iL, iC, iP, iV, iT = c("OpnPric"), c("HghPric"), c("LwPric"), c("ClsPric"), c("PrvsClsgPric"), c("TtlTradgVol"), c("TtlTrfVal")
    if iSym < 0 or iC < 0 or iP < 0:
        return rows, by
    at = lambda f, i: f[i].strip() if 0 <= i < len(f) else ""
    for f in rd:
        if len(f) < len(head) - 2:
            continue
        ser = at(f, iSer)
        if iTp >= 0 and at(f, iTp) != "STK":
            continue
        if (ser not in NSE_SHARES) if exch == "NSE" else (ser in BSE_DEBT):
            continue
        r = dict(sym=at(f, iSym), isin=at(f, c("ISIN")), name=at(f, iName), series=ser, open=num(at(f, iO)), high=num(at(f, iH)),
                 low=num(at(f, iL)), close=num(at(f, iC)), prev=num(at(f, iP)), volume=num(at(f, iV)), turnover=num(at(f, iT)))
        if not r["sym"] or r["close"] <= 0 or r["prev"] <= 0 or r["sym"] in by:
            continue
        r["change"] = (r["close"] - r["prev"]) / r["prev"] * 100
        rows.append(r)
        by[r["sym"]] = r
    return rows, by


def latest(exch):
    now = dt.datetime.now(IST)
    d = now.date() if now.hour >= 19 else now.date() - dt.timedelta(days=1)
    last = None
    for _ in range(12):
        if d.weekday() < 5:
            try:
                rows, by = parse(bhav_csv(exch, d), exch)
                if len(rows) > 50:
                    day = dict(exchange=exch, source=f"{exch} bhavcopy", date=d, rows=rows, by=by)
                    mark_new_listings(day)
                    return day
            except Missing:
                pass
            except Exception as e:  # network trouble: remember it, try the day before
                last = e
        d -= dt.timedelta(days=1)
    raise RuntimeError(str(last) if last else "no bhavcopy in the last 12 days")


def mark_new_listings(day):
    """Marks shares that didn't trade on the previous trading day. On a share's first day the 'previous close'
    is its issue price, so the change is the listing gain (ATOMBERG +40% on 18 Dec 2026); for a share that
    hadn't traded it is several days' move. Neither is one day's move, and brokers' top gainers leave them out."""
    d = day["date"] - dt.timedelta(days=1)
    for _ in range(8):
        if d.weekday() < 5:
            try:
                _, before = parse(bhav_csv(day["exchange"], d), day["exchange"])
                if len(before) > 50:
                    for r in day["rows"]:
                        r["new"] = r["sym"] not in before
                    return
            except Exception:
                pass
        d -= dt.timedelta(days=1)


NIFTY500_URL = "https://nsearchives.nseindia.com/content/indices/ind_nifty500list.csv"


def nifty500():
    """ISINs of the Nifty 500, NSE's broad index: the list most brokers' top gainers and losers use."""
    rd = csv.DictReader(io.StringIO(get(NIFTY500_URL).decode("utf-8", "replace")))
    return {(row.get("ISIN Code") or "").strip() for row in rd} - {""}


def movers(day, gainers, universe, count=COUNT, index=None):
    """universe: 'n500' (Nifty 500 members), 'liquid' (≥ ₹5 crore traded, price ≥ ₹20) or 'all'.
    New listings are always left out (see mark_new_listings)."""
    def keep(r):
        if r.get("new"):
            return False
        if universe == "n500":
            return r["isin"] in index
        if universe == "liquid":
            return r["turnover"] >= 5e7 and r["close"] >= 20
        return True
    out = [r for r in day["rows"] if keep(r) and (r["change"] > 0 if gainers else r["change"] < 0)]
    out.sort(key=lambda r: -r["change"] if gainers else r["change"])
    return out[:count]


# ---------------- history (History.java) ----------------

def yahoo_get(path):
    last = None
    for host in ("https://query2.finance.yahoo.com", "https://query1.finance.yahoo.com"):
        for attempt in range(3):
            try:
                return get(host + path, ua="Mozilla/5.0")
            except urllib.error.HTTPError as e:
                last = e
                if e.code == 429:
                    time.sleep(2 + 3 * attempt)
                    continue
                break
            except Exception as e:
                last = e
                break
    raise last


def yahoo(exch, sym):
    ysym = sym + (".BO" if exch == "BSE" else ".NS")
    j = json.loads(yahoo_get(f"/v8/finance/chart/{urllib.parse.quote(ysym)}?range=2y&interval=1d"))
    res = j["chart"]["result"][0]
    q = res["indicators"]["quote"][0]
    dates, bars = [], []
    for i, t in enumerate(res.get("timestamp") or []):
        c, h, l, o = q["close"][i], q["high"][i], q["low"][i], q["open"][i]
        if c is None or h is None or l is None or c <= 0:
            continue
        d = dt.datetime.fromtimestamp(t, IST).date()
        if dates and dates[-1] == d:
            dates.pop(); bars.pop()
        dates.append(d)
        bars.append([c if o is None else o, max(h, c), min(l, c), c])
    if not bars:
        raise RuntimeError("no prices")
    return dict(date=dates, bars=bars, source="Yahoo Finance")


def from_bhavcopies(day, sym):
    dates, bars = [], []
    d, got, misses = day["date"], 0, 0
    while got < 90 and misses < 25:
        if d.weekday() < 5:
            try:
                _, by = parse(bhav_csv(day["exchange"], d), day["exchange"])
                got += 1
                r = by.get(sym)
                if r:
                    dates.insert(0, d)
                    bars.insert(0, [r["open"], max(r["high"], r["close"]), min(r["low"], r["close"]), r["close"]])
            except Exception:
                misses += 1
        d -= dt.timedelta(days=1)
    if len(bars) < 30:
        raise RuntimeError(f"not enough history for {sym}")
    return dict(date=dates, bars=bars, source=f"{day['exchange']} bhavcopy")


def with_day(s, d, r):
    """Make sure the bhavcopy day itself is the last bar (Yahoo is sometimes a day behind)."""
    if s["date"] and s["date"][-1] >= d:
        i = len(s["date"]) - 1
        while i > 0 and s["date"][i] > d:
            i -= 1
        if s["date"][i] == d and r["high"] > 0:
            s["bars"][i][3] = r["close"]
        return s
    hi = r["high"] if r["high"] > 0 else r["close"]
    lo = r["low"] if r["low"] > 0 else r["close"]
    s["date"].append(d)
    s["bars"].append([r["open"] if r["open"] > 0 else r["close"], max(hi, r["close"]), min(lo, r["close"]), r["close"]])
    return s


def load_history(day, r):
    try:
        s = yahoo(day["exchange"], r["sym"])
    except Exception:
        s = from_bhavcopies(day, r["sym"])
    return with_day(s, day["date"], r)


# ---------------- maths (Ta.java) ----------------

def isnan(v):
    return v != v


def sma(x, p):
    o, s, cnt = [NAN] * len(x), 0.0, 0
    for i, v in enumerate(x):
        if isnan(v):
            s, cnt = 0.0, 0
            continue
        s += v; cnt += 1
        if cnt > p:
            s -= x[i - p]; cnt = p
        if cnt == p:
            o[i] = s / p
    return o


def ema(x, p):
    n, o = len(x), [NAN] * len(x)
    s = 0
    while s < n and isnan(x[s]):
        s += 1
    if s + p > n:
        return o
    e, k = sum(x[s:s + p]) / p, 2.0 / (p + 1)
    o[s + p - 1] = e
    for i in range(s + p, n):
        e = x[i] * k + e * (1 - k); o[i] = e
    return o


def atr(h, l, c, p):
    n, o = len(c), [NAN] * len(c)
    if n < p + 1:
        return o
    tr = [h[0] - l[0]] + [max(h[i] - l[i], abs(h[i] - c[i - 1]), abs(l[i] - c[i - 1])) for i in range(1, n)]
    a = sum(tr[1:p + 1]) / p
    o[p] = a
    for i in range(p + 1, n):
        a = (a * (p - 1) + tr[i]) / p; o[i] = a
    return o


def rsi(c, p):
    n, o = len(c), [NAN] * len(c)
    if n <= p:
        return o
    g = sum(max(c[i] - c[i - 1], 0) for i in range(1, p + 1)) / p
    l = sum(max(c[i - 1] - c[i], 0) for i in range(1, p + 1)) / p
    o[p] = 100 if l == 0 else 100 - 100 / (1 + g / l)
    for i in range(p + 1, n):
        d = c[i] - c[i - 1]
        g = (g * (p - 1) + max(d, 0)) / p
        l = (l * (p - 1) + max(-d, 0)) / p
        o[i] = 100 if l == 0 else 100 - 100 / (1 + g / l)
    return o


def sd(x, p):
    o = [NAN] * len(x)
    for i in range(p - 1, len(x)):
        w = x[i - p + 1:i + 1]; m = sum(w) / p
        o[i] = math.sqrt(sum((v - m) ** 2 for v in w) / p)
    return o


def sd_change(c, p):
    n = len(c)
    d = [NAN] + [c[i] - c[i - 1] for i in range(1, n)]
    o = [NAN] * n
    for i in range(p, n):
        w = d[i - p + 1:i + 1]; m = sum(w) / p
        o[i] = math.sqrt(sum((v - m) ** 2 for v in w) / (p - 1))
    return o


def quantile(s, q):
    pos = q * (len(s) - 1); lo = int(math.floor(pos)); hi = min(len(s) - 1, lo + 1)
    return s[lo] + (s[hi] - s[lo]) * (pos - lo)


def bands(h, l, c):
    n = len(c)
    a, s = atr(h, l, c, ATR_N), sd_change(c, SD_N)
    unit = [0.5 * a[i] + 0.5 * s[i] if not isnan(a[i]) and not isnan(s[i]) else NAN for i in range(n)]
    ratio = [abs(c[i + 1] - c[i]) / unit[i] if i + 1 < n and unit[i] > 0 else NAN for i in range(n)]
    lo70, hi70, lo95, hi95 = ([NAN] * (n + 1) for _ in range(4))
    q70 = q95 = NAN
    for t in range(n):
        if not unit[t] > 0:
            continue
        r = sorted(v for v in ratio[max(0, t - CALIB_DAYS):t] if not isnan(v))
        if len(r) < MIN_CALIB:
            continue
        a70, a95 = quantile(r, 0.70), quantile(r, 0.95)
        lo70[t + 1] = c[t] - a70 * unit[t]; hi70[t + 1] = c[t] + a70 * unit[t]
        lo95[t + 1] = max(0, c[t] - a95 * unit[t]); hi95[t + 1] = c[t] + a95 * unit[t]
        if t == n - 1:
            q70, q95 = a70, a95
    tested = in70 = in95 = 0
    for i in range(max(1, n - TEST_DAYS), n):
        if isnan(lo70[i]):
            continue
        tested += 1
        in70 += lo70[i] <= c[i] <= hi70[i]
        in95 += lo95[i] <= c[i] <= hi95[i]
    return dict(lo70=lo70, hi70=hi70, lo95=lo95, hi95=hi95, q70=q70, q95=q95, tested=tested, in70=in70, in95=in95,
                atr=a[-1], sd=s[-1])


SHORTS = ["RSI", "MACD", "50-day avg", "20/50 avg", "Bollinger"]
RULES = ["RSI(14): below 30 says up, above 70 says down", "MACD(12,26,9): above its signal line says up",
         "Price above its 50-day average says up", "20-day average above 50-day average says up",
         "Bollinger(20,2): below lower band says up, above upper says down", "Baseline: always guess up"]


def signals(c):
    n = len(c)
    r = rsi(c, 14)
    e12, e26 = ema(c, 12), ema(c, 26)
    macd = [e12[i] - e26[i] if not isnan(e12[i]) and not isnan(e26[i]) else NAN for i in range(n)]
    sig = ema(macd, 9)
    s20, s50, bsd = sma(c, 20), sma(c, 50), sd(c, 20)
    calls = [[0] * n for _ in range(6)]
    for i in range(n):
        calls[0][i] = 0 if isnan(r[i]) else 1 if r[i] < 30 else -1 if r[i] > 70 else 0
        calls[1][i] = 0 if isnan(sig[i]) else 1 if macd[i] > sig[i] else -1
        calls[2][i] = 0 if isnan(s50[i]) else 1 if c[i] > s50[i] else -1
        calls[3][i] = 0 if isnan(s50[i]) or isnan(s20[i]) else 1 if s20[i] > s50[i] else -1
        pb = NAN if isnan(bsd[i]) or bsd[i] == 0 else (c[i] - (s20[i] - 2 * bsd[i])) / (4 * bsd[i])
        calls[4][i] = 0 if isnan(pb) else 1 if pb < 0 else -1 if pb > 1 else 0
        calls[5][i] = 1
    last = n - 1
    out = []
    for k in range(6):
        cl = rt = 0
        for t in range(max(0, n - 1 - SIGNAL_DAYS), n - 1):
            call, move = calls[k][t], c[t + 1] - c[t]
            if call == 0 or move == 0:
                continue
            cl += 1
            rt += (move > 0) == (call > 0)
        out.append(dict(rule=RULES[k], short=SHORTS[k] if k < 5 else None, now=0 if k == 5 else calls[k][last], calls=cl, right=rt))
    s200 = sma(c, 200)
    readings = [["Bollinger(20,2)", [s20[last] - 2 * bsd[last], s20[last] + 2 * bsd[last]]], ["RSI(14)", r[last]],
                ["20 / 50 / 200-day avg", [s20[last], s50[last], s200[last]]]]
    return out, readings


def lean(sigs):
    total = votes = 0
    for g in sigs:
        if g["short"] is None or g["now"] == 0 or g["calls"] < 10:
            continue
        rate = 100.0 * g["right"] / g["calls"]
        total += rate if g["now"] > 0 else 100 - rate
        votes += 1
    return dict(pUp=total / votes if votes else 50, votes=votes)


def action_note(s, day, r):
    """The bhavcopy's previous close isn't split/bonus adjusted; Yahoo's history is."""
    i = bisect.bisect_left(s["date"], day["date"]) - 1
    if i < 0:
        return "Newly listed: no earlier prices, so the change is measured from the listing price."
    p = s["bars"][i][3]
    if abs(p / r["prev"] - 1) <= 0.15:
        return None
    return (f"Probably a split, bonus or other corporate action, not a real move: after adjustment the previous "
            f"close was ₹{p:,.2f}, so the day's change was {(r['close'] - p) / p * 100:+.2f}%.")


def rnd(v, k=2):
    if isinstance(v, list):
        return [rnd(x, k) for x in v]
    return None if v is None or isnan(v) else round(v, k)


def analyse(day, r):
    s = load_history(day, r)
    h = [b[1] for b in s["bars"]]; l = [b[2] for b in s["bars"]]; c = [b[3] for b in s["bars"]]
    n = len(c)
    m = bands(h, l, c)
    sigs, readings = signals(c)
    a = max(1, n - CHART_DAYS)
    return dict(
        source=s["source"],
        note=action_note(s, day, r),
        # past days: [date, close, lo70, hi70, lo95, hi95]; next: the band for the next trading day
        bars=[[s["date"][i].isoformat(), rnd(c[i]), rnd(m["lo70"][i]), rnd(m["hi70"][i]), rnd(m["lo95"][i]), rnd(m["hi95"][i])] for i in range(a, n)],
        next=None if isnan(m["lo70"][n]) else rnd([m["lo70"][n], m["hi70"][n], m["lo95"][n], m["hi95"][n]]),
        tested=m["tested"], in70=m["in70"], in95=m["in95"], q70=rnd(m["q70"]), q95=rnd(m["q95"]),
        atr=rnd(m["atr"]), sd=rnd(m["sd"]),
        signals=sigs, lean=lean(sigs), readings=[[k, rnd(v)] for k, v in readings],
    )


def build_exchange(exch):
    day = latest(exch)
    picks = {}
    lists = {}
    try:
        index = nifty500()
    except Exception as e:
        print(exch, "no Nifty 500 list:", e, file=sys.stderr)
        index = None
    for uni in ("n500", "liquid"):
        if uni == "n500" and not index:
            continue
        for gainers in (True, False):
            rows = movers(day, gainers, uni, index=index)
            lists[uni + ("_gainers" if gainers else "_losers")] = [r["sym"] for r in rows]
            for r in rows:
                picks[r["sym"]] = r
    stocks = {}

    def one(r):
        try:
            return r["sym"], analyse(day, r)
        except Exception as e:
            return r["sym"], dict(error=str(e))

    with cf.ThreadPoolExecutor(3) as ex:  # more than 3 at once makes Yahoo answer 429
        for sym, res in ex.map(one, picks.values()):
            r = picks[sym]
            stocks[sym] = dict(sym=sym, name=r["name"], close=r["close"], prev=r["prev"], change=round(r["change"], 4),
                               turnover=r["turnover"], **res)
    return dict(exchange=exch, source=day["source"], date=day["date"].isoformat(), shares=len(day["rows"]),
                left_out=sum(1 for r in day["rows"] if r.get("new")), lists=lists, stocks=stocks)


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "Hello-Nsebse/data.json"
    data = dict(generated=dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), exchanges={}, errors={})
    for exch in ("NSE", "BSE"):
        try:
            data["exchanges"][exch] = build_exchange(exch)
            print(exch, data["exchanges"][exch]["date"], len(data["exchanges"][exch]["stocks"]), "stocks")
        except Exception as e:
            data["errors"][exch] = str(e)
            print(exch, "failed:", e, file=sys.stderr)
    if not data["exchanges"]:
        sys.exit("no exchange answered")
    with open(out, "w") as f:
        json.dump(data, f, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
    print("wrote", out)


if __name__ == "__main__":
    main()
