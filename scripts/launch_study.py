"""Publish the Alouette launch comparison from the latest retained source edition."""
from collections import Counter
import gzip
from html import escape
import json
import re

STUDY_PATH = "launch-groups/alouette/"
LAUNCHES = {"1962-049": "Alouette I", "1965-098": "Alouette II"}
TYPES = {"PAY": "Payload", "R/B": "Rocket body", "DEB": "Debris", "UNK": "Unknown"}


def member_table(launch, label, members):
    lines = [
        f'<section><h2>{label} · {launch}</h2>',
        '<div class="table-wrap"><table><caption>Individual CelesTrak records</caption>',
        '<thead><tr><th scope="col">Object / NORAD record</th><th scope="col">Designator</th>',
        '<th scope="col">Type</th><th scope="col">Owner code</th><th scope="col">Decay date</th></tr></thead><tbody>',
    ]
    for r in sorted(members, key=lambda row: row["OBJECT_ID"]):
        cat = r["NORAD_CAT_ID"]
        if not re.fullmatch(r"\d{1,9}", cat):
            raise ValueError("Invalid NORAD ID in launch study")
        decay = r["DECAY_DATE"] or ("Status D, date unreported" if r["OPS_STATUS_CODE"] == "D" else "Unreported")
        lines.append(
            f'<tr><td><a href="https://celestrak.org/satcat/records.php?CATNR={cat}">{escape(r["OBJECT_NAME"])} ({cat})</a></td>'
            f'<td>{escape(r["OBJECT_ID"])}</td><td>{TYPES[r["OBJECT_TYPE"]]}</td>'
            f'<td>{escape(r["OWNER"] or "Unreported")}</td><td>{escape(decay)}</td></tr>'
        )
    lines.extend([
        '</tbody></table></div>',
        f'<p><a href="../../?launch={launch}#launch-groups">Open launch group {launch}</a>.</p></section>',
    ])
    return "\n".join(lines)


def build_study(stage, tool, visit_counter):
    index = json.loads((stage / "data/index.json").read_text())
    entry = max(index["captures"], key=lambda record: record["capturedAt"])
    if not re.fullmatch(r"captures/[\dTZ]+-[a-f0-9]{10}\.json\.gz", entry["file"]):
        raise ValueError("Invalid capture path for launch study")
    with gzip.open(stage / "data" / entry["file"], "rt", encoding="utf-8") as source:
        capture = json.load(source)
    groups = {launch: [] for launch in LAUNCHES}
    object_id = capture["fields"].index("OBJECT_ID")
    for row in capture["rows"]:
        identifier = row[object_id]
        if identifier[:8] in groups and re.fullmatch(r"\d{4}-\d{3}[A-HJ-NP-Z]{1,3}", identifier):
            groups[identifier[:8]].append(dict(zip(capture["fields"], row)))
    summary_rows, member_tables = [], []
    for launch, members in groups.items():
        counts = Counter(r["OBJECT_TYPE"] for r in members)
        cells = "".join(f"<td>{count}</td>" for count in [len(members), *(counts[key] for key in TYPES)])
        summary_rows.append(f'<tr><th scope="row">{launch}</th>{cells}</tr>')
        member_tables.append(member_table(launch, LAUNCHES[launch], members))

    root_url = f'https://coolcode.ca{tool["url"]}'
    coverage = capture["coverage"]
    scope = "The retained capture includes all source owner codes and object types."
    if coverage["owners"] or coverage["objectTypes"]:
        scope = (f'Counts cover owner codes {", ".join(coverage["owners"]) or "all"} '
                 f'and object types {", ".join(coverage["objectTypes"]) or "all"} in this capture.')
    page = stage / STUDY_PATH / "index.html"
    html = page.read_text()
    for token, value in {
        "CANONICAL": root_url + STUDY_PATH,
        "VISIT_COUNTER": visit_counter,
        "EDITION": escape(capture["sourceUpdatedAt"].replace("T", " ").replace("Z", " UTC")),
        "COVERAGE": escape(scope),
        "SUMMARY": "".join(summary_rows),
        "RECORDS": "\n".join(member_tables),
    }.items():
        html = html.replace("{{" + token + "}}", value)
    if "{{" in html:
        raise ValueError("Unresolved launch study template token")
    page.write_text(html)
    urls = "".join(f"<url><loc>{escape(url)}</loc></url>" for url in (root_url, root_url + STUDY_PATH))
    (stage / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + urls + '</urlset>\n'
    )
