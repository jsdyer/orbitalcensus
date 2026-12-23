# Orbital Census

Explore CelesTrak's satellite catalogue by name, NORAD number, owner, object type and launch cohort. Retain dated source editions and compare catalogue changes without making every visitor query CelesTrak.

<!-- coolcode:guide -->
Try Alouette I and II, Hubble and Webb, or the first ISS module. Choose Browse to inspect the other objects associated with a launch. The catalogue also lets you filter by year, owner and object type or compare dated captures. Orbit times lets you compare the International Space Station with Nimiq 2 or search for your own pair. Switch to groups to compare the median orbit times of Canadian and worldwide payloads. Choose Hear a satellite for a recorded radio sample and its waterfall plot, then find the same object in Satellite Pass.
<!-- /coolcode:guide -->

## How to use it

1. Open [Orbital Census](https://coolcode.ca/orbitalcensus/) and search any object in the retained catalogue. Search covers names, international designators, NORAD IDs and known owner labels. All owner codes in the capture appear in the selector.
2. Filter by type, reported state and launch year. Counts and charts reflect the filtered rows. Launch-cohort charts count objects associated with a launch decade; the distinct-launch count groups international designators by `YYYY-NNN`.
3. Open a name to inspect all 17 retained source fields. **Decay recorded** means a nonempty `DECAY_DATE` or status `D`; **active payload** follows CelesTrak's `+`, `P`, `B`, `S`, `X` definition. This includes standby, spare and extended-mission payloads.
4. Select a retained capture and an earlier baseline to inspect additions, absences and changed values. Comparisons use complete captures, independently of search filters. Different configured coverage cannot be compared as if it were the same population.
5. **Save capture JSON** downloads a regular decompressed JSON receipt. **Export filtered CSV** downloads the current selection; formula-leading text is prefixed with an apostrophe for spreadsheet safety. **Import capture** accepts the receipt JSON or original `.json.gz`; imported data exists only in this tab and is not uploaded or permanently saved.

## Comparing launch groups

Type a satellite name or choose a worked pair. Familiar names such as Hubble and Webb use their NORAD numbers. Otherwise exact catalogue names take priority over partial matches. A name matching several launches offers up to twelve recent launch IDs to choose from. Narrow the name or use the separate catalogue search for more matches.

You can also enter a launch ID (`1962-049`), full designator (`1962-049A`), or NORAD catalogue number (`424`). Add a second identifier to compare counts by object type, reported decay and owner codes. A full designator or catalogue number must identify an actual row in the selected capture. The group uses every matching record in that capture, independent of the object-search filters. **Browse** opens the matching records with an exact launch-ID search so you can inspect, refine or export them. The action in an individual record opens its launch group.

The shared URL accepts `?launch=1962-049&with=1965-098`. It opens the latest published capture. Imported files and personal search text are not included in generated links. The [Alouette worked comparison](https://coolcode.ca/orbitalcensus/launch-groups/alouette/) rebuilds from the newest retained capture and includes the source edition, complete member rows and links to CelesTrak records. The [Alouette Field Note](https://coolcode.ca/field-notes/alouette-launch-catalogue/) explains the mission context.

The international designator encodes the launch year, launch number within that year and a piece code. Sharing its launch ID establishes a catalogue association. Debris may separate or be recorded later. A capture configured for a subset of owners or types may omit companions. Use the displayed coverage and edition when citing a count.

## Orbit times

One lap means one trip around Earth. Both markers start at the top for illustration. Their positions and ring sizes convey timing only. To read the number, 5.17 laps means five complete trips and 17% of the next one.

**[Compare named objects](https://coolcode.ca/orbitalcensus/?view=periods&objectA=25544&objectB=27632&hours=8)** starts with A as the International Space Station and B as Canada’s Nimiq 2. Try Hubble and Alouette I, or search locally by name, NORAD number or international designator. Choose Use as A or Use as B. The clock divides elapsed minutes by each object’s saved period in minutes. Shared links retain only the selected catalogue numbers and duration and open the latest published edition. A missing period leaves that marker unavailable.

The named mode reuses the daily CelesTrak SATCAT capture that powers Launch catalogue. It needs no new key, collector or per-visitor upstream request. The [field definitions](https://celestrak.org/satcat/satcat-format.php) identify Earth orbit by `ORBIT_CENTER=EA` and `ORBIT_TYPE=ORB`. A finite positive `PERIOD` is required. A reported decay date or status D excludes a record. These records can include inactive payloads, rocket bodies and debris. Search terms and imported files stay in the tab. The named view always uses the published capture, independent of local imports.

**Compare groups** starts with A as Canadian payloads and B as worldwide payloads including Canada. A marker represents its group’s middle orbit time. No individual is identified by these medians. The two modes use separate sources and can cover different objects.

[How many laps while you sleep?](https://coolcode.ca/orbitalcensus/?view=periods) compares two groups in the saved [U.S. Space Command (USSPACECOM) Space-Track.org GP summary](https://coolcode.ca/orbitalcensus/data/periods.json). Choose the two owner codes, object types, launch-year ranges and period bands independently. Start with Canada vs worldwide. The speed of each timing dial comes from the median period of the selected objects. Play a day in 24 seconds, drag the clock, compare shares by period or download both groups as CSV. The rings show elapsed cycles only. Their distance from the centre has no physical meaning. The share link records the filters and duration and opens the current edition. See [older editions](https://github.com/jsdyer/orbitalcensus/commits/main/web/data/periods.json).

USSPACECOM grants blanket approval to redistribute basic SSA data with attribution. See [Redistribution of Basic SSA Information and API usage guidelines](https://www.space-track.org/documentation), [GP fields](https://www.space-track.org/basicspacedata/modeldef/class/gp/format/html), and [CelesTrak source code labels](https://celestrak.org/satcat/sources.php). This comparison covers recent public GP records, separately from the full CelesTrak catalogue. It counts each object once per group, including inactive payloads. Older launch years reflect today's sample. No past orbit population is inferred.

The **Orbital Census · Refresh orbit periods** workflow runs at 20:37 UTC daily or on manual dispatch from main. It uses the repository secrets `SPACETRACK_USERNAME` (Space-Track account email) and `SPACETRACK_PASSWORD` for a private session in the read-only collection job. A single GP query requests records without a decay date, with an epoch newer than ten days before the check. The exact query URL is in the summary. Recent successful captures suppress new requests for 65 minutes. No per-visitor requests go to the provider. Avoid concurrent GP requests on this account and wait at least an hour after a failed GP request before retrying.

The script screens for duplicate catalogue IDs, invalid values and reference times outside the ten-day window or over one day ahead. A forward-dated epoch is a model reference time. It does not describe a future observation. It converts `MEAN_MOTION` to minutes per orbit as 1,440 divided by revolutions per day, rounded to 0.1 minute. It groups counts by owner code, type, launch year and rounded period. Unknown years are recorded as zero and excluded when either year filter is set. No raw records, session cookies or individual identifiers are saved by this collector. A separate job checks the report schema, time range and count before committing it. Failures preserve the previous edition. Both collection workflows feed the same Pages build.

## Sources and interpretation

- [CelesTrak SATCAT](https://celestrak.org/satcat/search.php) and its [official downloadable CSV](https://celestrak.org/pub/satcat.csv).
- [SATCAT format and queries](https://celestrak.org/satcat/satcat-format.php), [operational status](https://celestrak.org/satcat/status.php), [owner code definitions](https://celestrak.org/satcat/sources.php).
- [CelesTrak usage policy](https://celestrak.org/usage-policy.php), checked 2026-11-23. The source is available without registration. Attribute CelesTrak when sharing its data; source records remain subject to the provider's applicable usage terms.

The initial retained source edition is **2026-11-22 21:56:02 UTC**, containing **71,423 catalogue objects** (full CSV coverage). Capture time is **2026-11-23 10:53:43 UTC**. These are a documented initial capture, not permanent limits or values hardcoded into the interface.

SATCAT is not a real-time position feed, a complete census of physical objects in space, or a collision assessment. It can include Earth, other-body, docked, landing and impact records. Objects can be catalogued long after launch. No decay date is not proof of continued orbit. A record absent from a newer capture is a catalogue difference, not an independently verified decay. Some source fields are missing or uncertain; they are not converted into zero. Owner codes can describe organizations and joint programmes, not just countries.

Period is minutes; inclination is degrees; apogee/perigee are kilometres; radar cross section is square metres. These source values have no independently supplied per-row element epoch here, so changing them does not alone establish a manoeuvre. Default capture comparison excludes these continuously varying fields. Original source field values are preserved as strings.

## Capture workflow

`Orbital Census · Refresh catalogue` runs daily at **10:17 UTC**, on manual dispatch, and when collector/configuration files change on `main`. It first checks the official `jsonDir.php`, at most once per hour locally. If the source edition and coverage have not changed, it updates `checkedAt` without downloading the CSV again. It requests gzip compression, makes at most one CSV download, and stops without retry or redirect following on HTTP errors. No per-visitor CelesTrak API requests are made.

The full source must have required fields, unique 1–9 digit NORAD IDs, recognized types, valid nonempty dates and the configured minimum row count. A drop below the configured previous-catalogue fraction fails validation. A failed fetch/validation leaves the last good committed data and deployment in place; the failed Actions run is the signal to investigate. Source `FILE_MTIME`, capture time and successful-check time remain separate. No synthetic history is generated.

A successful collection commits `web/data/`; a `workflow_run` then checks/builds/publishes the current `main`. Ordinary source pushes build offline from the last capture. The Pages workflow cancels superseded runs and its deployment job serializes deployments. GitHub schedules may be delayed or disabled after inactivity; the visible dates show what is actually retained.

Fourteen source captures are retained by default in the site; older files are removed from its current tree but remain available through Git history. Download a capture for independent retention. Captures use gzip to keep the complete catalogue practical; the page uses the browser's native `DecompressionStream` (a current mainstream browser is required). Regular JSON imports do not require gzip support.

## Expand or customize

Edit **`web/config.json`**:

| Setting | Meaning |
| --- | --- |
| `coverage.owners` | Owner codes to retain, or `[]` for all. Example `["CA", "US", "ESA"]`. |
| `coverage.objectTypes` | `PAY`, `R/B`, `DEB`, `UNK`, or `[]` for all. |
| `presets` | Convenience buttons. Each supports `label`, `query`, `owner`, `yearMin`, `yearMax`; all are optional except a useful label. |
| `pageSize` | Rows per table page (UI bounds 10–200). |
| `retainedCaptures` | Number of compressed captures retained (2–60). |
| `comparisonFields` | Source field names compared by default. The UI can include all orbital measurements. |
| `minimumRecords` | Minimum full-source row count, default 1,000; validation guard, not a display limit. |
| `minimumRetainedFraction` | Reject a suspicious source-size drop compared with the previous source catalogue (default 0.95). |
| `maxSourceBytes` | Source download/decompression bound, default 25 MB. |

For a new button, append—for example—`{"label":"Landsat", "query":"LANDSAT", "owner":""}` to `presets`. The search itself already accepts that input. Adding an owner code requires no UI edits; the owner selector derives from the selected capture.

Commit and push configuration changes. They trigger **Refresh catalogue**, then **Check and publish**. A successful source check less than an hour old suppresses another request; if necessary wait until that hour has elapsed, then run **Actions → Orbital Census · Refresh catalogue → Run workflow**. Coverage changes preserve older receipts with their original coverage and deliberately prevent misleading cross-coverage removal counts. `[]` already retains all owners and types, so no code change is needed to inspect objects beyond the starting presets.

Run locally with:

```sh
python3 scripts/refresh.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

The collector's `--source-stamp 'YYYY-MM-DD HH:MM:SS UTC'` option is for bootstrapping from a directory response already retrieved within the current hour; ordinary runs should not use it. The source endpoints are constants in `scripts/refresh.py`, not arbitrary visitor-controlled URLs. Never change them to unverified proxies.

## Privacy and implementation

App source lives in `web/`, the collector/builder in `scripts/`, and meaningful tests in `tests/`. No runtime dependencies, API keys, backend, third-party map tiles or visitor uploads are needed. Inputs, imported files and selections stay in memory; only your explicit downloads leave a local copy. CoolCode's shared aggregate visit counter may run separately and does not receive tool inputs. Source links open CelesTrak only when selected.

The initial `.json.gz` keeps the exact normalized source columns plus SHA-256 of the original CSV, source URL, edition time and retrieval time. `web/data/index.json` lists retained captures and counts. Update only validated source data; never fabricate a historical capture to populate the comparison panel.

See also [Launch Ledger](https://coolcode.ca/launchledger/) and [Satellite Pass](https://coolcode.ca/satpasses/).

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [orbits.yml](.github/workflows/orbits.yml) and [refresh.yml](.github/workflows/refresh.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/orbitalcensus/actions) with the published timestamps in the [target list](https://github.com/jsdyer/jsdyer.github.io/blob/main/services/refresh-watchdog/targets.json).
<!-- /schedule-reliability -->

## Hear a satellite

[Tiangong](https://coolcode.ca/orbitalcensus/?norad=48274#radio) is one of five
fixed public [SatNOGS observations](https://network.satnogs.org/observations/).
The [SatNOGS API](https://librespacefoundation.gitlab.io/satnogs/satnogs-network/api.html)
data, unchanged waterfall PNGs and adapted audio excerpts are licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Credit the
station and observation on each card. Source Ogg URLs, station names,
observation IDs, UTC intervals and excerpt offsets are in
[observations.json](web/radio/observations.json). Files are served locally.
Open the plot to request the original image. Audio is received radio data and
can include substantial noise. The source label describes the transmitter.

To reproduce a clip, open the linked source Ogg and use the listed offset
in seconds. The MP3 is trimmed, levelled, faded and transcoded.
```sh
ffmpeg -ss OFFSET -i original.ogg -t 18 -af 'loudnorm=I=-23:TP=-3:LRA=7,afade=t=in:st=0:d=0.15,afade=t=out:st=17.8:d=0.2' -ar 24000 -ac 1 -b:a 64k -map_metadata -1 ID.mp3
```
To expand, review an observation returned by
`https://network.satnogs.org/api/observations/?norad_cat_id=25544&status=good`,
check both files and station credit, and add the new NORAD ID to Satellite Pass
only if that object is in the visual orbit feed. The links carry only public
NORAD numbers. Catalogue refreshes do not change these historical observations.
