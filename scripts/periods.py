"""Reduce one GP response to counts. No credentials, IDs or raw records leave the process."""
from collections import Counter
from datetime import datetime, timezone, timedelta, date
from http.cookiejar import CookieJar
from math import isfinite
from pathlib import Path
import json
import os
import re
import sys
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, build_opener, HTTPRedirectHandler, HTTPCookieProcessor


HOST = "https://www.space-track.org"
SOURCE = HOST + ("/basicspacedata/query/class/gp/DECAY_DATE/null-val/EPOCH/%3Enow-10/"
                 "predicates/NORAD_CAT_ID,OBJECT_TYPE,COUNTRY_CODE,LAUNCH_DATE,MEAN_MOTION,EPOCH/format/json")
CREDIT = "U.S. Space Command (USSPACECOM), Space-Track.org, General Perturbations (GP). Aggregated by CoolCode."
KEYS = ["owner", "type", "launchYear", "periodMinutes", "count"]
KINDS = {"PAYLOAD": "PAY", "ROCKET BODY": "R/B", "DEBRIS": "DEB", "UNKNOWN": "UNK", "OTHER": "UNK"}
DEST = Path(__file__).resolve().parents[1] / "web/data/periods.json"
MINIMUM = 10_000


def iso(dt):
    return dt.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def parse(dt):
    value = datetime.fromisoformat(dt)
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


class Stay(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def download():
    user = os.environ.get("SPACETRACK_USERNAME", "").strip()
    password = os.environ.get("SPACETRACK_PASSWORD", "")
    if not user or not password:
        raise SystemExit("Space-Track account configuration is missing.")
    cookies = CookieJar()
    opener = build_opener(Stay, HTTPCookieProcessor(cookies))
    opener.addheaders = [("User-Agent", "CoolCode-OrbitalCensus/1.0 (+https://coolcode.ca/orbitalcensus/)")]
    phase = "sign in"
    try:
        form = urlencode({"identity": user, "password": password}).encode()
        with opener.open(Request(HOST + "/ajaxauth/login", data=form), timeout=35) as response:
            if b"login failed" in response.read(2048).lower() or not len(cookies):
                raise SystemExit("Space-Track did not accept the login. Verify the account email and password.")
        phase = "GP"
        with opener.open(SOURCE, timeout=100) as response:
            size = 20_000_000
            body = response.read(size + 1)
            if len(body) > size:
                raise SystemExit("Unexpected GP response size.")
            data = json.loads(body)
            if not isinstance(data, list):
                raise SystemExit("No GP records returned. Check the approved account and query.")
            return data
    except HTTPError as exc:
        raise SystemExit(f"Space-Track {phase} returned HTTP {exc.code}. Previous edition retained.") from None
    except Exception:
        raise SystemExit(f"Space-Track {phase} unsuccessful. Previous edition retained.") from None
    finally:
        if phase == "GP":
            try:
                with opener.open(HOST + "/ajaxauth/logout", timeout=15):
                    pass
            except Exception:
                pass
        cookies.clear()


def owner(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[A-Z0-9][A-Z0-9 /&-]{0,5}|[?]",value))


def summarize(records, now):
    if not isinstance(records, list) or not records:
        raise ValueError("Expected GP rows")
    counts, seen = Counter(), set()
    earliest = latest = None
    for row in records:
        try:
            identifier = str(row["NORAD_CAT_ID"])
            if not re.fullmatch(r"[0-9]{1,9}", identifier) or identifier in seen:
                continue
            epoch = parse(row["EPOCH"])
            if not now-timedelta(days=10) <= epoch <= now+timedelta(days=1):
                continue
            motion = float(row["MEAN_MOTION"])
            if not isfinite(motion) or not 0 < motion < 20:
                continue
            period = round(1440 / motion, 1)
            year = date.fromisoformat(row["LAUNCH_DATE"]).year if row["LAUNCH_DATE"] else 0
            if year and not 1957 <= year <= now.year:
                continue
            code = (row["COUNTRY_CODE"] or "").strip().upper()
            kind = KINDS.get((row["OBJECT_TYPE"] or "").strip().upper(), "UNK")
            counts[(code if owner(code) else "?", kind, year, period)] += 1
            seen.add(identifier)
            earliest = min(earliest or epoch, epoch)
            latest = max(latest or epoch, epoch)
        except (KeyError, TypeError, ValueError, AttributeError, OverflowError):
            continue
    if not counts or len(seen) < len(records)*0.95:
        raise ValueError("Insufficient valid GP records")
    return dict(source=SOURCE, credit=CREDIT, checkedAt=iso(now), earliestEpoch=iso(earliest),
                latestEpoch=iso(latest), objects=len(seen), omitted=len(records)-len(seen),
                fields=KEYS, rows=[[*key, counts[key]] for key in sorted(counts)])


def validate(result, now, previous=None):
    if (set(result) != {"source","credit","checkedAt","earliestEpoch","latestEpoch","objects","omitted","fields","rows"}
            or result["credit"] != CREDIT or result["source"] != SOURCE or result["fields"] != KEYS):
        raise ValueError("Invalid report")
    stamp = parse(result["checkedAt"])
    if not now-timedelta(hours=2) <= stamp <= now+timedelta(minutes=5):
        raise ValueError("Unexpected check time")
    if not stamp-timedelta(days=10,seconds=1) <= parse(result["earliestEpoch"]) <= parse(result["latestEpoch"]) <= stamp+timedelta(days=1):
        raise ValueError("Unexpected epoch")
    for key in ("checkedAt","earliestEpoch","latestEpoch"):
        if iso(parse(result[key])) != result[key]:
            raise ValueError("Unexpected date format")
    total = 0
    for code, kind, year, period, n in result["rows"]:
        if not (owner(code) and kind in KINDS.values() and type(year) is int and (year == 0 or 1957 <= year <= now.year)
                and type(period) in (float,int) and 72 <= period < 1_000_000
                and type(n) is int and n > 0):
            raise ValueError("Invalid period group")
        total += n
    if (type(result["objects"]) is not int or result["objects"] != total or total < MINIMUM
            or type(result["omitted"]) is not int or not 0 <= result["omitted"] <= total*0.06):
        raise ValueError("Invalid totals")
    if previous and (total < previous["objects"]*0.85 or stamp <= parse(previous["checkedAt"])):
        raise ValueError("Incomplete or old edition")


def main():
    now = datetime.now(timezone.utc)
    previous = json.loads(DEST.read_text()) if DEST.exists() else None
    if len(sys.argv) > 1:
        result = json.loads(Path(sys.argv[1]).read_text())
    else:
        if previous and now-parse(previous["checkedAt"]) < timedelta(minutes=65):
            print("Recent edition retained without an API call.")
            return
        result = summarize(download(), now)
    validate(result, now, previous)
    DEST.write_text(json.dumps(result, separators=(",",":")) + "\n")
    print("Space-Track GP", result["objects"], "objects in", len(result["rows"]), "period groups.",
          result["omitted"], "records excluded.")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        raise SystemExit("Unexpected GP format, time, count or file. Previous data unchanged.") from None
