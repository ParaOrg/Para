# The commuter redesign

The public map in the look of the commuter Figma file, `0U3mSMkDgwYQTWS7V2dpGw` (pages A to I, and a Prototype page). The studio's redesign is a file and a plan of its own.

## Decisions

1. **The look** is Direction 2: Transit's and Citymapper's way of putting the list first, in Para's own colours and Livvic.
2. **The route card shows both ways** (part `47:1017`): one card a route, one arrow line for each way it goes, each with its own distance. A full phone sheet holds one route fewer, and the fare is smaller.
3. **Light and dark.** Every new colour has both. The Sampaguita and Barya themes are for later.
4. **Screens say "hintuan"**, as the glossary does.
5. The words of the optional phone number wait for the lawyer.

## Rules for every step

- Look first, behaviour second: a step that changes the look does not change how routes, fares or walks are worked out.
- Commuters never read the database (ADR 0001). Saved places, recents and the ride stay on the phone.
- Each step is checked at 320 and 360 wide, and against the page's size limits. The shared chunk is at 79.8 of its 80 kB and the first load at 419.7 of 420, so a step that adds code must take some out or load it later.

## Steps

| Step | What a commuter sees | Needs |
| --- | --- | --- |
| 1 | Colours, light and dark: nothing yet | |
| 2 | The route card, both ways | the nearest place to board for the other way |
| 3 | Home | 2, and a rule for where Para's map ends |
| 4 | The map and its buttons | 3 |
| 5 | Search and the place card | 1 |
| 6 | Route detail | 2 |
| 7 | Routes here and the hintuan card | 2 |
| 8 | Go here | 5, 6 |
| 9 | Opening, messages and install | 3, and a real iPhone |
| 10 | Saved places and routes | 3, 5, 6 |
| 11 | Dark mode | 1 to 9 |
| 12 | Riding now | a real ride with Para open |
| 13 | The get-off reminder and arriving | 12, and a second ride |
| 14 | Account and settings | Record and Account back on para.ph |
| 15 | What you helped | Record and Account back on para.ph |

My commute, milestones, the two extra themes and the train ride with waits come later.
