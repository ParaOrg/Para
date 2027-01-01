# System design

How data moves through Para today, in five pictures. For the code's structure, see
[the code's structure, generated](architecture.md). The words follow [CONTEXT.md](../CONTEXT.md).

## 1. The whole system

Two apps share one website. Editors draw in the studio, which reads and writes the database.
Once a night, the publish turns the database into plain files. Commuters' phones read only those
files.

```mermaid
flowchart LR
  editor(["Editor or owner"])
  commuter(["Commuter"])

  subgraph site["para website on Cloudflare Workers"]
    studio["Studio at /studio/"]
    publicmap["Public map at /"]
    files[("Map files: index, line files, signboards")]
  end

  db[("Supabase: tables, sign-in, signboard bucket")]
  publish["Publish: nightly GitHub workflow"]
  repo[("GitHub repo, main branch")]
  osrm["OSRM router (snaps lines to roads)"]
  tiles["Basemap host: Para tiles server"]

  editor --> studio
  studio -- "reads and saves" --> db
  studio -- "snap requests" --> osrm
  db -- "published rows, read-only" --> publish
  publish -- "commits files" --> repo
  repo -- "every push deploys" --> site
  commuter --> publicmap
  publicmap -- "reads" --> files
  publicmap -- "reads" --> tiles
```

- The studio and the public map are two pages of one build, served from one place.
- The public map never talks to Supabase. Its only data is the map files (ADR 0001).
- The commuter's position stays on the phone. The locator never sends it to Para or stores it.
  The map does move to it, so the basemap host gets tile requests for that area, as for any map view.
  With Para's own tiles server that host is Para's (ADR 0007); with OpenFreeMap it is theirs.

## 2. From an edit to a live map

```mermaid
sequenceDiagram
  actor E as Editor
  participant S as Studio
  participant DB as Supabase
  participant P as Publish workflow
  participant G as GitHub main
  participant A as GitHub Actions, deploy.yml
  participant CF as Cloudflare

  E->>S: Draw a line, name its ends, save
  S->>S: Save checks in the panel
  S->>DB: Write rows, signed in
  DB->>DB: RLS: is the caller on the editor list?
  Note over DB: Saved. Commuters do not see it yet.
  P->>DB: 04:00 Manila, read the published rows as publish_reader (the publishable key until its secret is set)
  P->>P: Thin each line, check it stays within 0.5 m
  P->>P: Refuse if a table or the signboards shrank by over 30 percent
  P->>P: Write the fares file, from the website's own fare tables
  P->>P: check-map-data: a broken link or a missing end stops it
  alt Nothing changed
    P->>P: Same bytes, no commit
  else Files changed
    P->>G: Commit public/data
    G->>A: Push runs Deploy
    A->>A: npm run build ends with check-build
    Note over A: check-build fails the deploy if any studio code, Supabase client or database address reaches the public page
    A->>CF: wrangler deploy
    CF-->>E: New map files are live
  end
  P->>G: Open, update or close the issue "The map needs a look"
```

- A failed publish, or a data warning, opens one GitHub issue for the owner. The first clean run
  closes it.
- The owner can run the publish by hand. "Force" skips the shrink guard, for a deliberate clear-out.

## 3. The public map opening

```mermaid
flowchart TD
  open(["Commuter opens /"]) --> worker{"Is a service worker installed?"}
  worker -- "No: first visit" --> net1["Page, app and index from the network"]
  net1 --> install["Worker installs and stores the app shell"]
  install --> warm["Asks again for the index, basemap style and first tiles, so they are stored"]
  worker -- "Yes: return visit" --> shell["App shell from the phone's store"]
  shell --> ask{"Index from the network within 3 seconds?"}
  ask -- "Yes" --> fresh["Fresh map. Copy stored."]
  ask -- "No: offline or slow" --> copy{"A stored copy?"}
  copy -- "Yes" --> stale["Stored map, with a notice and its publish date"]
  copy -- "No" --> fail["Error with Try again"]
  fresh --> update{"New app version waiting?"}
  stale --> update
  update -- "Yes" --> banner["Banner: Update Para. Tap reloads into it."]
  update -- "No" --> done(["Map ready"])
  banner --> done
```

What is cached where on the phone:

| Store                        | Holds                                 | Rule                                                    |
| ---------------------------- | ------------------------------------- | ------------------------------------------------------- |
| Precache                     | The public page's code, fonts, icons  | Replaced by a new version; never while the app is open  |
| `map-file`                   | The latest index                      | Network first, 3 s timeout, one copy                    |
| `map-lines`                  | Each line file ever opened            | Network first, 3 s timeout, up to 4,000                 |
| `signboards`                 | Signboard pictures                    | Cache first; each name is new when a board changes      |
| `basemap-meta`, `basemap-tiles` | Basemap style, fonts, tiles viewed | Up to 30 days each                                      |

- The index and line files are asked with `no-cache`: the server says "unchanged" cheaply.
- The worker checks for a new app version on each open and every hour. It never updates itself
  while open, so a ride on screen is never thrown away. The commuter taps the banner to update
  now; otherwise the new version starts on the next open, once every tab and app window has closed.
- When the phone runs out of space, the worker deletes four stores whole: `map-lines`,
  `signboards`, `basemap-meta` and `basemap-tiles`. The line files and signboards kept for
  offline use go too; only the index and the app itself stay.
- An index too new for an old app says so, and its Reload installs the newest app.
- The studio sits inside the worker's reach, but its pages and code always come from the network.
  When the worker controls a studio tab, the studio's basemap style and tiles are cached like the
  public map's.

## 4. Where each kind of data lives

| Data                                     | Owner   | Format                                | Who can read it                          |
| ---------------------------------------- | ------- | ------------------------------------- | ---------------------------------------- |
| Routes, directions, hotspots, links      | Studio  | Supabase tables                       | Editors, the publish, the backup; until `close_map_reads` is applied, anyone with the publishable key |
| Control points and road segments         | Studio  | Columns on the direction table        | Editors, the backup; until `close_map_reads` is applied, anyone with the publishable key |
| Signboards                               | Studio  | SVG files in a public bucket          | Anyone with the file's name              |
| Editor list                              | Owner   | `private.editor`, not exposed         | Nobody through the API                   |
| GPS traces (`gps_session`)               | Studio  | Table, unused today                   | The editor who recorded it               |
| Drawing draft                            | Studio  | The browser's local storage           | That browser only                        |
| Index, line files                        | Publish | JSON in `public/data/`, in git        | Everyone; served by Cloudflare          |
| Fares                                    | The code (`fares.ts`, `rail-fares.ts`) | `public/data/fares.v1.json`, written from it | Everyone; the commuter apps read it      |
| Signboard copies                         | Publish | SVG in the R2 bucket `para-signboards`, and in `public/data/signboards/` until they are untracked (ADR 0016) | Everyone; served at `/data/signboards/` by the site Worker |
| Older indexes for installed apps         | Publish | `index.v5.json`, `index.v4.json`, `index.v3.json`, `index.json` | Everyone                            |
| Cached map, lines, tiles                 | Phone   | Service worker caches                 | That phone only                          |
| The commuter's position                  | Phone   | Memory only                           | That phone only; never sent to Para or stored |

**RLS in a line:** only signed-in editors on the editor list may read or write the route tables, and
`publish_reader` may read what the published files are made of (until `close_map_reads` is applied,
anyone may read the approved rows; `.scratch/close-database-reads/spec.md`); GPS traces are each editor's own.

## 5. Decisions

Recorded:

- [ADR 0001](adr/0001-commuters-read-a-published-file.md): commuters read published static files,
  never the database.
- [ADR 0002](adr/0002-route-names-are-generated-from-the-ends.md): a route's name is generated
  from its ends, with no override.
- [ADR 0023](adr/0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md): the commuter apps in
  the stores are native, on one shared Kotlin core, and read the same published files.

Made in the code, with no ADR yet (candidates):

- The map files live in git and deploy with the site. Git history is the archive of every
  published map.
- The index carries a shape number. A new shape gets a new file path, and the old one keeps
  being written for a month at least, and for as long as a commuter app in the stores reads it
  ([the published map's contract](published-map-contract.md)).
- The public page and the studio are one build. `check-build.mjs` proves the studio stays off
  the public page.
- Writes are locked to an editor list in the database (RLS), not by the studio's UI.
- The app never updates itself while open. The commuter taps to update.
- The publish refuses a sudden shrink, and fails loudly through one GitHub issue.
- The studio snaps lines with the public OSRM demo router.

## 6. Contributors and the studio's maps

Built since the pictures above, which do not show them yet:

- **Contributors:** a contributor records a contribution on the contributor page at
  `/contribute/`, in a browser or in the contributor app, the same page inside an Android shell
  (ADR 0006). A contributor has an account (name, email, number, password), kept across phones.
  Save uploads the contribution to Supabase through `features/contribute/api/`, the page's only
  way to the database; it is never public. See
  [`.scratch/contribute/`](../.scratch/contribute/spec.md).
- **The studio's maps:** three maps behind one switch. The Contributors map shows every
  contribution as it came, for editors only. Editors draw on the Playground (Draft, then
  Published), and the Public map shows what commuters get. See
  [`.scratch/studio-maps/`](../.scratch/studio-maps/spec.md).

## 7. Not yet built

- **Train tracking:** for LRT and MRT riders, on their own phones. See
  [`.scratch/train-tracking/`](../.scratch/train-tracking/spec.md).
