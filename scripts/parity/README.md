# The parity cases

The commuter apps in the stores have their own copy of Para's route rules, in Kotlin ([ADR 0023](../../docs/adr/0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md)). The parity cases keep that copy in agreement with this one: questions, each with the answer this repository's own code gives. The Kotlin core must give the same answers.

The committed cases are in [`tests/parity-cases/`](../../tests/parity-cases/). No answer is written by hand.

## Make them again

```
npm run parity:export
```

Do it whenever `tests/unit/parity-cases-test.mjs` fails: a rule in `routes/model/`, `geo/` or `published/` now gives another answer. Read the diff first. One case is one line, so it shows which answers changed. If you meant them to change, commit the new files with the rule, and tell `para-mobile`. If you didn't, the rule is broken.

## Copy them to `para-mobile`

Copy every `.json` file in `tests/parity-cases/` into `parity-fixtures/`, and note there which commit of this repository they came from.

## The files

| File | What it holds |
| --- | --- |
| `map-kept.json` | A real published map, held still: `index`, as `index.v6.json` is served, and `lines`, its line files. The browser suites' own copy (`tests/e2e/fixtures/frozen-map.mjs`), so a nightly publish never moves a case |
| `map-made-up.json` | A small made-up map for what the kept one has none of: a box with a bound, a station's entrances, the EDSA Carousel, a P2P, a line drawn from its far end (`made-up-map.mjs`) |
| `reader.json` | Which files the reader takes, which rows it leaves out, what it refuses |
| `fares.json` | A jeep's and the Carousel's fares by distance and date, a train's between every two stations, and the date in Manila |
| `fare-file-published.json` | The published fares file, `fares.v1.json`, as the publish writes it |
| `fare-file-made-up.json` | A small made-up fares file for what the published one has none of: a fare not begun yet, other modes and lines, another discount and rounding (`made-up-fares.mjs`) |
| `fares-from-file.json` | The same rides as `fares.json`, priced from the published fares file, with the same answers; the made-up file's rides; and which fares files the reader takes |
| `directions.json` | Each direction's ends, words, vehicle, colours, bound and default way round |
| `timelines.json` | Each trip's rows, length, fare, time and green stretches |
| `rides.json` | Rides picked on a trip, and where each row's dot sits |
| `hotspots.json` | The hintuan card's boxes and route cards, and a station's code |
| `lists.json` | Lists of route cards, and which directions the idle map draws |
| `boarding.json` | Where a trip opened from the routes near you is boarded, and where a loop's trip leaves from |
| `nearby.json` | The routes near a point and their fares, whose point that is, and a walk's distance in words |

Each file of cases says what its fields mean (`about`) and which functions gave the answers (`functions`). A case is an `input` and its `expected`. A file that covers several rules names one in each case (`rule`). `map` in an input is a map file: `kept` or `made-up`. `file` in `fares-from-file.json` is a fares file: `published` or `made-up`, or the file itself where the case is about reading it.

## Comparing

- **Metres** are rounded to the centimetre and **coordinates** to 6 decimals. Compare them within 0.05 m and 0.000002°, since two languages' last digits differ. Everything else must be equal, the order of a list included.
- **Read the map through the core's own reader,** not a second parser, so the cases test it too.
- **Routes exactly as near as each other** are ordered by their place's name as a person would sort it (`localeCompare`, not its bytes), and with the same name, by the order their directions come in the index. Points where two routes differ by under a centimetre are left out, since a float's last digit would decide.
- **`rowsOutside`** in `rides.json` is a set. Its order says nothing.

## Not covered

- What is worked out in a component: which fare rule a card asks (`cards/trip-facts.ts` and `cards/near-route-words.ts`, which read today's date; `faresOf` in `cases/timeline-cases.mjs` follows them on a fixed one), the ferry's "Free" (its fare here is null), the words around the numbers, and anything about how the map or a card is drawn.
- "Where am I", which is the phone's own location.
- Place search and Go here, which the first version does not have.
- When to use a kept copy of the map, which depends on the network. [The contract](../../docs/published-map-contract.md) says it.

## Where the website itself is not settled

Two answers the website gives today look like faults. The cases don't hold the apps to them:

- **The hintuan card's cards** follow the rule its counter uses (`hintuanCardShows`): a route's default way is read from all its directions. The website's card list reads it from only the directions at the box (`hintuan-card.tsx`), and can come out empty at a box served one way only. The two agree on every box of the kept map, and part on the made-up map's `gitna-west`.
- **Vice Versa on a trip opened from the routes near you** can board the trip at another box of the very place it goes to (`placesBoarding` in `board-split.ts` leaves out only the destination's own box). `boarding.json` leaves those points out.

## Add a case

Add it to the file under `cases/` that covers its rule, by calling the rule. A new file of cases goes in `parity-files.mjs` and in the table above. If the kept map has nothing like it, add to the made-up map.
