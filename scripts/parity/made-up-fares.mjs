// A small made-up fares file for what the published one has none of: a fare that starts in the
// future, a mode and a line the website prices no ride of, fields no reader knows, another
// discount and rounding, half a rounding step, a discount with part of a centavo in it, and two
// stations with no fare between them.

/** A rule or a table that starts after every date the other cases ask about. */
export const FUTURE = '2030-01-01';

const line = (name, tables) => ({
  line: name,
  stations: [['Uno', 'First Street'], ['Dos'], ['Tres']],
  tables,
});

const table = (from, far) => {
  const card = [
    [null, 1350, far],
    [1350, null, 1350],
    [far, 1350, null],
  ];
  const ticket = card.map((row) => row.map((fare) => fare && fare + 200));
  const half = (rows) => rows.map((row) => row.map((fare) => fare && fare / 2));
  return {
    from,
    source: 'Made up',
    regular: { card, ticket },
    discounted: { card: half(card), ticket: half(ticket) },
  };
};

export const madeUpFares = () => ({
  schema: 1,
  weather: 'rain',
  free: [{ mode: 'ferry', colour: 'violet' }, { mode: 'cable_car' }],
  by_distance: [
    {
      mode: 'jeepney',
      rules: [
        {
          from: '2026-01-01',
          minimum: 1400,
          minimum_km: 4,
          per_km: 200,
          discount_percent: 20,
          round_to: 25,
          source: 'Made up',
        },
        {
          from: FUTURE,
          minimum: 1300,
          minimum_km: 2,
          per_km: 350,
          discount_percent: 50,
          round_to: 100,
          source: 'Made up',
          aircon: true,
        },
      ],
    },
    {
      mode: 'bus',
      rules: [
        {
          from: '2026-01-01',
          minimum: 1800,
          minimum_km: 5,
          per_km: 298,
          discount_percent: 20,
          round_to: 25,
          source: 'Made up',
        },
      ],
    },
  ],
  by_station: [
    line('LRT-1', [table('2026-01-01', 2000), table(FUTURE, null)]),
    line('MRT-7', [table('2026-01-01', 3000)]),
  ],
});
