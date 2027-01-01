# Para

Ground-truthed jeepney routes for Metro Manila: an editor draws where the jeeps
actually go and where people actually board, and a public map shows it. The
words below are the ones the app, the plan and the owner use; where several
existed, one was chosen.

Para was called ParaPo until 2026-10-27. A few names keep the old one because
they cannot change: the R2 bucket `parapo-tiles` (a bucket cannot be renamed)
and the tile archives in it (`tiles/parapo-*.pmtiles`, which the live
`current.json` names), the weekly backups (`parapo-*.sql.gz.gpg`), the
contributor app's signing key with its secret `PARAPO_KEY_PASSPHRASE`, and the
old site's addresses on `villaralvorovic2.workers.dev`, retired: the owner deleted their
Workers on 2026-11-23, so they answer 404 (`docs/operations/retire-old-site.md`).

## Language

### Routes

**Route**:
A named pair of ends that jeeps run between, in both directions — `Tala – SM
Fairview`. A route is its two ends; it has no name of its own. A loop is the
exception: it has no ends at all, and its signboard is its name.
_Avoid_: line, service

**Direction**:
One way of riding a route — `Tala → SM Fairview` or `SM Fairview → Tala`.
Every route has exactly two; a loop, one. A direction owns its line; the route owns the ends.
_Avoid_: variant, leg; trip (a direction is a trip only while its card is open — see Trip)

**Outbound** / **Return**:
The direction from head to tail (papunta), and the direction from tail to
head (balikan). Both are just directions; neither is the "real" one. On a
train line a direction is called by its bound: Northbound or Southbound on
LRT-1 and MRT-3, Eastbound or Westbound on LRT-2.
_Avoid_: forward/backward, inbound (meaningless here)

**Slot**:
A direction that exists but has no line yet. Every route but a loop is born
with its return as a slot, so the card can always be flipped and the studio
always knows what is undrawn.
_Avoid_: missing direction, placeholder

**Head** / **Tail**:
A route's two ends, both places. The head is where the jeeps are based and
wait; the name reads head first. Shared by both directions. Either end may
be a hintuan — "Tala – Malaria" ends where the jeeps turn around, terminal
or not. Each end is held as one box of its place, the route's own. Where the
place has several terminals the editor picks which, and the trip names the
direction's own start box when it is a terminal — `Cubao – Fairview`, from
EJeep Cubao Terminal; on the way back, the tail's (not yet built). The studio's screens call them **Origin** / **Destination** (the
owner's, 2026-11-05: more formal and easier to understand); the concept stays
Head / Tail in the code, the database and this glossary.
_Avoid_: start/end, from/to (those belong to a direction); Origin and
Destination outside the studio's labels

**Via**:
The one place that tells apart two routes sharing both ends by different
roads — `Tala – Novaliches via Zabarte`. Absent unless needed.

**Loop**:
A route that goes round one way with no ends — `UP – Ikot`. Commuters and
editors read it as **Ikot** (the owner's word, 2026-10-17, in a list's row and
in a trip's header where "Papunta" would stand); the concept is Loop in code
and here. It has one direction, its line closed on where it began, and no
head, tail, return or SWITCH; every place on it is a stop, a terminal box on
it counting as one. It is called by its signboard, which a loop must have. The
same streets the other way round are another loop with a signboard of its own
— `UP – Toki`.
_Avoid_: paikot (said of two-ended routes whose two directions make a circle,
as `loop-closing.ts` has it), circular route, ring

**Tip** (of a loop's trip):
Where a loop's timeline starts: the place whose card the trip was opened
from, else the one nearest the commuter, else the first its line passes as
drawn. A place, not only a hintuan: a terminal's box on a loop counts. Not an
end: a ride goes on round past it, and it is chosen once, when the trip opens,
so nothing moves under the rider.
_Avoid_: start (a ride's), head, origin

**Line**:
The drawn geometry of one direction: the road it follows, snapped to the
street network.
_Avoid_: shape, path, geometry (implementation words)

**Extension**:
A new route that borrows an existing direction's line and adds road at one
end — `Tala – SM Fairview` becomes `Tala – Novaliches`. Its own route, grouped
by the end it shares. Drawn with the studio's Extend (built 2026-09-25).
_Avoid_: variant, branch

**Attached start** / **Attached end**:
A short extra line from another terminal that joins a route's main line
partway along (an attached start), or leaves it partway along to another
terminal (an attached end). For routes that leave from more than one
terminal yet are one route, with one main line and one name. A route may
have several of each. The route keeps its name, the main start's; an attached
stretch never renames it. On the way back, an attached terminal can be where
the jeep ends. Drawn in the studio's Attach mode. Planned, decided
2026-11-05, not built (ADR 0009).
_Avoid_: branch, variant, second start, sub-route

**Signboard**:
The short informal wording a jeep is called out by — `TALA – SM FAIRVIEW` —
written by the editor in the jeepneys' own style. Since 2026-11-05 the
studio no longer asks for it on a route: a signboard picture from the
**signboard library** stands for it. A loop still needs a name, typed in a field
labelled **Ikot name** and stored as the signboard, so existing loops keep
theirs. It is the editor's words, never the app's: the route name is
generated, the signboard is not.
_Avoid_: route name, label

**Signboard library**:
The studio's own list of signboard pictures, each kept once, with a name and
the hotspots it belongs to. A direction that passes one of them is
**offered** the signboard; it **shows** it only once an editor switches it on.
It is listed by city: the one most of a signboard's hotspots stand in.
Taking a signboard out hides it from the library and changes no route.
[ADR 0022](docs/adr/0022-a-signboard-picture-is-kept-once-and-offered-by-hotspot.md)
_Avoid_: gallery, catalogue, assets

### Places

**Hotspot**:
One drawn box on the ground where something about jeeps happens: a terminal
or a hintuan. A hotspot has a name (what is written there) and may have an
informal name (what people say). A hintuan may say its bound.
_Avoid_: stop, box, area, polygon

**Bound** (of a box):
The one way of travel a hotspot's box serves: Northbound, Southbound,
Eastbound or Westbound. A direction going the other way as it passes skips the
box. Optional; most boxes have none and serve every direction that passes.
A hintuan's only: a terminal has none, and nor does a train's or the ferry's
station, an MRT-7 one too, which serves both ways.
[ADR 0021](docs/adr/0021-a-box-can-say-its-bound-and-a-station-marks-its-entrances.md)
_Avoid_: direction (a direction is one of a route's two ways)

**Entry point** (of a station):
Where people enter a train's or the ferry's station, marked by an editor with
the bound it serves, or Both. It belongs to the station, not to a route. The
studio says Entry point, the public map **Entrance**. Editors mark them in the
studio; the public map draws them, and its cards say them in words (ADR 0021).
_Avoid_: gate, exit, access point

**Terminal**:
A kind of hotspot: where a route's jeeps are based, stage and wait. A place
may have any number, each with its own name: Cubao's EJeep Cubao Terminal and
Cubao Mercury (the owner, 2026-12-15). The studio's pickers choose one within
its place, and place search lists them all (not yet built).
[ADR 0015](docs/adr/0015-a-place-can-have-many-terminals.md)
_Avoid_: using "terminal" to mean a route's end — that is head or tail, and
a tail can be a hintuan

**Hintuan**:
A kind of hotspot: where people wait and board along the way. A place may
have any number.
_Avoid_: stop, bus stop, pick-up point

**Place**:
Every hotspot that shares one informal name — Cubao's two terminals and its
hintuans are one place, Cubao. Routes end at places; route names read places,
so two routes between the same two places share a name, whichever terminals
they leave from, until a via tells them apart. A place is nothing but its name shared by its hotspots.
_Avoid_: cluster, group, general hotspot

**Name** (of a hotspot):
What is written on the ground: "SM Fairview Terminal B".
_Avoid_: official name, formal name

**Informal name**:
What people say: "SM Fairview". What route names and cards read, and the
pickers too, beside a terminal's ground name; what makes hotspots one place.
_Avoid_: nickname, alias (an alias is something else)

**Alias**:
Another way people say the same place — "Fairview", "SM City Fairview" — kept
so a search can match it. Never shown as the place's name.

**Establishment**:
A shop, bank, ATM, pharmacy, eatery or the like that the map draws from
OpenStreetMap, as a round marker in its family's colour, while Location Labels
show. Not a place: no route ends at one, and Para never draws one itself.
_Avoid_: POI, point of interest (the tiles' word), business

**Landmark** (on the map):
A big place the map names from city zoom, as Apple Maps does: the airport
(NAIA) and its terminals, a mall, a university, a hospital or a big park,
each from the zoom its size earns it, as a marker with its name, until the
basemap's own markers take over. From Para's own file of OpenStreetMap's
places (`map-landmarks.v1.json`). Not a place: no route ends at one. Place
search's landmarks are a wider list, its own file, with the streets,
barangays and schools a search can match.
_Avoid_: POI, point of interest

**Area** (in search):
A city, municipality or barangay, from OpenStreetMap's boundaries
(`public/data/areas/v1/`): what area search finds. Picked in the studio, it is
outlined (its **boundary**). Not a place: no route ends at one. Where the area
index is read, its barangays take the place of the landmark file's barangay
points.

### A direction and its places

**Passes** (a direction passes a hotspot):
The direction's line enters the hotspot's box, or comes within five metres of
its edge — a hintuan is drawn on the roadside and the line follows the road,
so they touch without crossing. Five metres reaches the box on this side of
the road and not the one across it. Passing is one of two ways a direction
comes to stop at a hintuan; the other is running **beside** it. On the map,
the stretch of the line that passes a hintuan is painted green.
_Avoid_: near (without the number), serves, links to

**Beside** (a direction runs beside a hintuan):
A road route's line does not pass the hintuan's box but runs beside it, a
lane or two out: within twenty metres, on the right of travel, where people
board from the kerb, alongside it for fifteen metres at least, and not
turning more than 45° where it comes nearest, as a line turning away at a
junction does. The route stops there when its line passes no box of that
place and the place is neither of its route's ends: it adds middle stops
only, and never moves a Start or an End. Fairview Center Mall, on Quirino
Highway, a lane out from the Cubao jeeps. A box across the road, on the
left, is not beside. Never a train's, the ferry's or the Carousel's: a line
stops only at its own stations. The stop is the stretch of line level with
the box, painted green as a passed hintuan's is, and the studio's list of a
hintuan's routes says "beside" after one that stops there so.
[ADR 0013](docs/adr/0013-road-routes-stop-beside-their-line.md)
_Avoid_: near, close to (without the rule), boarding spot

**Stops at** (which hintuans a direction lists):
Of the hintuans its line passes or runs beside, a direction lists those its
route stops at. A road route — a jeep, a bus, a UV Express — stops at every
hintuan it passes, a train's or the EDSA Carousel's station too: a bus down
Taft beside LRT-1 lists Quirino, Vito Cruz and Gil Puyat, each row read by
the station's own name; and at a hintuan it runs beside. A box with a bound is
skipped by a direction going the other way, unless it is the direction's own
start or end. Never a ferry's station: it is on the river, not the road. A
line — a train, the ferry, the EDSA Carousel — stops only at its own line's
stations, never at the road hintuans under its track, along its river or its
busway. The timeline, the
links, a ride's start and end and the green stretch all follow it. A station
has no babaan side until the owner designs one; its entry points say which
entrance serves which bound. [ADR 0010](docs/adr/0010-road-routes-list-the-stations-they-pass.md)

**Babaan side** (of a direction at a hintuan):
The right-hand side of the road in the direction's travel, papunta and
balikan alike. A box drawn across both sides of the road serves both
directions; each uses the half on its own right. No second box is needed, and
nothing is recorded per direction — the side follows from which way the line
runs. Where an editor draws one box for each side, each may say its bound.
_Avoid_: east side, north side (compass sides change with the road; a box's
**bound** is the way of travel, not a side)

**Timeline**:
A direction as its string of places in travel order: where it leaves from,
every hintuan it passes, where it is going; on a loop, from its tip round to
the tip again. What a signboard lists, generated. The hintuans the line passes
before its Start, or past its End, are rows too, above where it leaves or under
where it goes, past a thin divider, and picked as any row is (the owner,
2026-11-30); a terminal there is not.
A row is the place; when the place has several boxes and the box has a name
of its own, the row reads both — `SM Fairview – Main Babaan`.
_Avoid_: stop list, itinerary, sequence

**Ride**:
A direction as it is ridden: its line in travel order from the place it
leaves, whichever way it was drawn, and what that order gives — the hintuans
in the order reached, the metres, the fare. A ride may start and end at any
hintuan it passes, or at either end of the direction, where its Start and End
are marked: the ride from there to there, priced between them, on the
direction's own line; an end picked before the start is ridden back
along it, its arrows turned to run from the start to the end. On the map a
lit direction is drawn as its ride: its arrows, its ends named, the stretch
between the picks. On a loop a ride only goes forward, round past the tip if
need be.
_Avoid_: journey, leg, run; trip (that is the card a ride is shown on)

**Start** / **End** (of a ride):
Where a ride starts and where it ends, marked S and E on the trip and on the
map. Until a rider picks them, where the direction leaves and where it goes.
A row tapped on the trip becomes the end; Set as start under it makes it the
start, and × Remove as start puts the start back where the direction leaves.
A start alone is no ride yet: the tiles and the map stay the whole trip's
until an end is picked. Where the direction leaves is marked on the first box
of its starting place that its line passes, and where it goes on the last box
of its ending place that it passes, not where the line starts and stops: a
jeep that runs on past Philcoa to turn round by City Hall, a place of its own,
is still marked at Philcoa, and one that sets off from Phase 5 on its way to
Kanlaon, a box of the same place, at Phase 5. Where the box the direction
leaves from (the route's head, or its tail on the way back) is a terminal, the
Start sits on that terminal instead, not on another box of its place that the
line passes first; the same for the End and the box it goes to (the owner,
2026-12-15, [ADR 0015](docs/adr/0015-a-place-can-have-many-terminals.md); not
yet built). Open: where a line passes another box of its place but never its
own, it is marked on that box for now, until the owner decides. The line beyond is drawn as the rest of it, each hotspot it passes
there named on its box as a stop is (boxes of one written name passed one
after another, once), and the line's own end bare. A line that passes no box
of the place keeps the mark at its own end. The ride runs between the marks:
nothing picked, the trip's Distance, fare and time run from the Start to the
End, and a ride with no start leaves from the Start, one to the End row stops
there; with a ride picked, the line before the Start and after the End is
drawn in the pale, with its stops.
_Avoid_: head/tail (those are the route's), origin/destination

### People and surfaces

**Owner**:
The one person who runs Para and edits its data.

**Editor**:
Anyone on the editor list, allowed to write. Since migration 0015
(2026-10-14) every editor edits every route and hotspot, not only their own;
a row still records who made it. The owner added two editors that day.
_Avoid_: admin, user

**Commuter**:
Anyone who opens the public map. Asks nothing of anyone: no account, no
permission, no tracking. Para will count how it is used without knowing whose
use it is
([ADR 0024](docs/adr/0024-apps-and-pages-send-anonymous-daily-usage-counts.md)).
On the contributor page, a tab away (App tabs), the same person may become a
contributor, by choice
([ADR 0004](docs/adr/0004-location-leaves-the-phone-only-by-choice.md)).
_Avoid_: user, visitor

**Studio**:
The editor at `/studio/`: three maps behind one switch, Contributors,
Playground and Public, and every drawing and saving tool.
_Avoid_: admin, dashboard, editor (that is a person)

**Contributors map**:
The studio's map of every contribution as it came: faint lines and hintos, for
editors only.
_Avoid_: Tracking map, heatmap

**Playground**:
The studio's map where editors draw. Every route and hotspot is drawn there as
a draft and published from there.
_Avoid_: Drafts map, sandbox, staging

**Draft** / **Published**:
A route or hotspot being drawn or changed, seen by editors only, one at a time
per route or hotspot; and what commuters get at the next publish. The studio's
**Publish** makes a draft published in one press (it was Draft → Pending →
Approved until 2026-11-05; Approved is Published's name in the database);
**Unpublish** takes a published route or hotspot off the public map at the
next publish and leaves it a draft to work on. Any editor publishes, their own
work included. A published route can have a draft of its next change at the
same time.
_Avoid_: pending, approve and send back (retired); push; staging

**Take down** / **Put back**:
What Unpublish does underneath: remove a published route or hotspot from the
public map at the next publish; undo it.
_Avoid_: delete (a taken-down row is kept)

**Public map**:
The map at `/`, read by commuters from the published map.
_Avoid_: visitor map, commuter map, the site

**Trip**:
A direction opened as a card, on the public map or in the studio: the ride's
timeline, kilometres and fare, SWITCH to the other direction, the other
routes out of where it leaves. One trip is open at a time; the card keeps
its colour and its height until it closes. On the public map an open trip
is the one route on the map: the others are off it, and take no tap, until
it closes. A start and an end picked on the trip price the ride between them.
_Avoid_: ride (that is what the trip shows), selected route, variant; and
never for a direction that is not open — the studio's "Draw the return trip"
means the return direction

**SWITCH**:
The button that turns a trip, a route list or a hintuan's card to the
route's other direction. It says Vice Versa (the owner, 2026-12-15), and on
a list or a hintuan's card it is pressed while the routes are turned. On a
train it names the bound a tap leads to (Southbound on a Northbound card)
and is not pressed, its word turning as it does. A list with jeeps and
trains together, and the ferry, say Vice Versa. On a jeep or the ferry it
keeps a picked start and end, each found on the other direction: the same
hintuan, else the nearest box of the same place, else let go. On a train it
lets them go, and the card shows the whole ride.
_Avoid_: Papunta / Pabalik (on the public map's SWITCH)

**Way round** (of a route on the public map):
Which of a route's two directions the public map shows by default, in its
lists and on the idle map alike: the one leaving from the end nearer the
commuter, when it is 500 m nearer; else from its north end, or its east end
on a route running mainly east–west. Vice Versa turns every route at once.
A hintuan's card goes by the compass alone. The studio shows each route as
drawn, outbound first.

**Routes near** (on the public map):
With no card open, the routes a commuter can catch within 400 m, in a straight
line, of their own place while the camera is on them, or of the middle in sight
once they have moved the map (the locate button brings their own place back).
Every one, nearest first, a card a route with both its directions on it where
both can be caught: each from where it is boarded, with how far off that is when
the two differ, and its fare from there. A direction that ends where they stand
is left out while the other leaves from there. A route that stops
anywhere counts too when its line passes within 400 m, though its places are
further: its card then names no place. Shown in the route list's own sheet,
resting at the middle as the list
opens, with Help make Para better last and no title or walk of their own. It
rests on the map: nothing closes it, and it lights no routes; a direction tapped
opens its trip from where the list was measured: a walk in footprints, with
its time at 80 m a minute, to a ring where it is boarded, the line ahead of
there in the card's colour and behind it in a paler shade of that colour, the
camera on the walk and the way ahead. A road route is boarded from the kerb on
its babaan side, a few metres out from its line. A route that stops anywhere (a jeepney, an e-jeepney, a UV Express,
a bus that is not P2P, a tricycle) is boarded at the point of its line nearest
the start, unless that is where it goes; any other, or that one then, at the
nearest place it boards. The walk follows the streets of the
map's own tiles, never a trunk road, found on the phone once the map settles;
with none found it is the straight line, drawn lighter. Vice Versa turns the
split and the walk goes to where the other direction is boarded, across the
road to the other kerb; a screen
reader hears the walk's time and where it ends. Closing it brings the camera
back. A direction is boarded
at its own start and at every place it passes, never at the place it goes to;
a loop at every place. Only the modes
the map's filter shows. At any zoom, with none within 400 m, Ways to explore
our app is back. Worked out on the phone from the published map; the place
never leaves it (ADR 0004).
_Avoid_: nearby stops, routes near me

**Middle in sight**:
The middle of the part of the public map the commuter can see: on a phone above
the sheet or the explore cards, on a wide screen the middle of the screen, the
panel on the left drawn over the map. Once the commuter moves the map, the
routes near are those within 400 m of it, read again each time the map comes to
rest, at any zoom. A 28 px ghost in the red of a ride's End label marks it
meanwhile, with the commuter's dot's eyes looking about and no ring round it:
solid at rest, see-through while the map moves. It pops out of the commuter's
own dot at the first pan, which lies dead meanwhile, grey with its accuracy
circle and beam, an X for each eye and still. When the locate button brings the
routes near back to them, the ghost flies home and pops into the dot, which only
then comes alive. These looks are placeholders until the owner designs them.
_Avoid_: centre circle

**Stripe** (on the public map):
A road mode's line on a road from zoom 15, in its card's colour, beside the
stripes of the other modes that run there: jeep, bus, UV Express, E-Jeep and
the EDSA Carousel. Below zoom 15 every road route is one pale-violet line.
Trains and the ferry have no stripe; they keep their own line. Planned,
decided, not built (`.scratch/route-lines-by-mode/`).
_Avoid_: band, track (a train's)

**Lane** (of a stripe):
Where a mode's stripe sits across the road, fixed for each mode: jeep in the
centre, UV Express and bus either side, E-Jeep and the EDSA Carousel outside
them. A mode missing from a road leaves its lane empty. Which side is which
is agreed when the map is published, so a route's two directions, and every
route sharing the road, put their stripes on the same side (the **lane side**
of a direction).

**Map design**:
The map drawn under the routes: Monochrome (the default, gray), Colour
(the Liberty style in Apple Maps' light palette, since 2026-10-16) and
Fiord (dark blue-gray, for night). The studio adds Warm
(Monochrome's drawing in olive, its main roads yellow; the studio's default),
Terrain (Colour with the hills) and Satellite. A commuter's pick is kept on
the phone; the studio keeps its own, so neither changes the other.

**Basemap host**:
The one address the map designs' styles, tiles, sprite and glyphs are read
from (`VITE_BASEMAP_HOST`). Para's own tiles server (`tiles.para.ph`)
on staging and `main`; OpenFreeMap wherever none is set. See
[ADR 0007](docs/adr/0007-para-serves-its-own-basemap.md).

**Map Style card**:
The card the layers button opens under it, at the map's top-right corner: a
picture of each map design with its name, the one shown ringed. A pick
switches the map behind it; ✕, Escape or a tap outside closes it. On the
public map its last row, Map data sources, opens the map's credits.

**Map's credits**:
Who the map comes from, as the licences ask: © OpenStreetMap contributors,
© OpenMapTiles, © Para contributors and the rest, kept in one place
(`map-attribution.ts`). The public map opens with them in one line in its
bottom corner, which fades after five seconds or as the commuter moves the
map; the Map Data Source sheet lists them whole, with their links, from the
Map Style card there and from the ⓘ in the studio and on the contributor page.

**Published map**:
The set of files the public map reads, rebuilt nightly from the studio's
approved data: the index, one line file per direction, and the signboards.
Commuters never read the database.
_Avoid_: export, snapshot, API, published file (the word from when it was one
file)

**Index**:
The first file the public map reads: every route with its ends and names,
every hotspot, the links, and an overview line per direction. It carries a
schema number; an app reads only the shape it knows.

**Line file**:
One direction's full line, read when the direction is lit or opened.

### Contributors

**Contributor**:
A person with an account on the contributor page: a name, an email, a number
and a password. The account is the person, not the phone: it keeps its
recordings across phones. The studio shows a phone's six characters, never who holds
it: the name, email and number are the owner's, to contact testers, and never
reach the studio. A commuter becomes one by creating an account on that page only. Deleting the
account removes the person (name, email, number, password and stats); their
contributions stay, tied to no one and without the words they typed, unless
they choose to delete those too. A kept contribution can then be removed only
by an editor, on request.
_Avoid_: driver, user, reporter

**Contribution**:
One recording on the contributor page, from tapping Start to tapping Save, as
it reaches the studio: its points (about one a second), its hintos and gaps, and what the
contributor typed: a start point name, an end point name, a description, what
was ridden. Never public.
_Avoid_: trip and ride (both taken; but one still being recorded is a ride: "Recording · 12:04"), ikot (said of a contribution it would be wrong: Ikot is the word shown for a loop, a route; see Loop), biyahe, session, track, trace

**Lakad** / **Sakay**:
The two modes a contribution is recorded in: on foot (Lakad, `walk` in code),
and on a vehicle (Sakay, `ride`). A recording starts on Lakad; the mode button
switches, as often as the contributor walks and boards. On the map walking is
dashed with a foot along it, riding solid. Distance and time are the whole
trip, walked and ridden; hintos count only on Sakay. A recording with no modes
(one made before modes) is all Sakay. They replace Papunta and Pabalik for
recordings only: a route's directions keep their own words (see Outbound /
Return, SWITCH).
_Avoid_: Papunta / Pabalik (for a recording), leg, way

**Hinto**:
A time the phone stood still in one spot while on Sakay: 8 seconds or more
within 25 metres, for now. Standing on Lakad is no hinto: on foot a person
stands for their own reasons. Many hintos at one spot, across many
contributions, suggest a hintuan. The database uses the same word.
_Avoid_: stop (the database's name for a hotspot), dwell, idle

**Gap**:
A stretch of a contribution with no location: the screen went off, a call came,
another app was in front, no fix came for 5 seconds, or the page was reloaded.
Not a Stop, which the contributor chose.
_Avoid_: pause; lost signal (only one of its causes)

**Contributor page**:
The page at `/contribute/` where a contribution is recorded: Start, Recording
(on Lakad or Sakay), Paused, Saved, and Account (the profile, with History
inside it). A page of its own, so the public map carries none of it. On the
production site it is served but unlisted, nothing on the public map linking to it, until
Record and Account are inside the commuter app (ADR 0019).
_Avoid_: driver app, driver link, tracker

**App tabs**:
The bar of three tabs at the foot of the public map and of the contributor
page, the same bar on both (`shared/ui/tab-bar.tsx`): **Map**, the public map;
**Record**, the contributor page's Start; and **Account**, its profile, or Sign
in, Create an account and Forgot password for someone with no account. On the
contributor page History is inside Account (Your recordings); a build with no
accounts has History in Account's place. Map is there only where the public
map is on show: not where the site shows Coming soon, and not in the Android
app until the app carries the public map itself; there the bar has two tabs.
The studio's Public map panel draws the map with no tabs, and so does the
public map on the production site, where the contributor page is unlisted
(ADR 0019).
_Avoid_: navbar, bottom nav, menu

**Contributor button**:
Retired: the Record tab is the way from the public map to the contributor
page now (App tabs).

### Planned, decided, not built

**Error report**:
A short, anonymous note the public map or the studio sends Para by itself when
something fails: what went wrong, on which page and version, and on what kind
of browser and device. It never holds a location, a route or place looked at,
what was typed, or who it was (ADR 0020). Not the route report, which a
commuter writes and sends on purpose about a problem with a route.
_Avoid_: crash report, telemetry, log

**Usage counts**:
The anonymous numbers the app or the public map sends Para about how it was
used: how often it was opened, how many trips were looked up, how many
searches found nothing. They never hold a location, a route or place looked
at, what was typed, or whose phone it was, and a commuter can turn them off
([ADR 0024](docs/adr/0024-apps-and-pages-send-anonymous-daily-usage-counts.md)).
_Avoid_: analytics, tracking, telemetry

**Short turn**:
A direction that ends early at a hotspot its parent already passes — "Tala to
Malaria only" — with no line of its own, only a window onto the parent's.
_Avoid_: sub-route, partial route

**Shortcut**:
A stretch of road a jeep sometimes takes instead of its usual stretch,
leaving the road at one point and rejoining it further on — `Tala Shortcut`,
nights only, rare. Drawn once, from the road and back to it; it belongs to
every direction that runs that part of the road, so one shortcut sits under
both `SM Fairview – Tala` and `Novaliches – Tala`. Not a route: same ends,
same timeline, only the middle differs.
_Avoid_: via (a whole different road, always), detour, alternate route
