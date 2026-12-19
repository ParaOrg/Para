-- Spike only (.scratch/walking-router/README.md, section 6). para-foot.lua plus a first try at the
-- owner's "footbridges first" rule, so the spike can measure it:
--   - a walk that crosses a big road (trunk or primary) on the ground pays about 200 m of walking
--     (CROSSING_SECONDS), so a footbridge or underpass that adds less than that wins;
--   - a dual carriageway's two halves pay half each, so the whole road pays once;
--   - a ground crossing with no junction within JUNCTION_METRES along the big road (mid-block)
--     pays MID_BLOCK_SECONDS (50 minutes), which the walk Worker reads as "no walk";
--   - big roads whose sidewalks are drawn as their own ways stay in the graph, in the class
--     `trunk` that every walk excludes, so a junction still sees them on both sides.
-- Small streets (secondary and below) are crossed directly, as before.
api_version = 4

local para = dofile('/profiles/para-foot.lua')

-- highway_turn_classification, 0-15: what process_turn can know of each road at a junction.
local STREET, FOOT, PRIMARY, PRIMARY_HALF, TRUNK, TRUNK_HALF = 0, 1, 2, 3, 4, 5
local BIG = { trunk = TRUNK, trunk_link = TRUNK, primary = PRIMARY, primary_link = PRIMARY }
local FOOTLIKE = {
  footway = true, path = true, steps = true, pedestrian = true, cycleway = true,
  corridor = true, platform = true, bridleway = true, track = true,
}
local WALKING_SPEED_MS = 5 / 3.6
local CROSSING_SECONDS = 200 / WALKING_SPEED_MS
-- OSRM keeps a turn cost in 16 bits of tenths of a second, so at most about 54 minutes.
local MID_BLOCK_SECONDS = 3000
local JUNCTION_METRES = 30

local function has_separate_sidewalk(way)
  for _, key in ipairs({ 'sidewalk', 'sidewalk:both', 'sidewalk:left', 'sidewalk:right' }) do
    if way:get_value_by_key(key) == 'separate' then return true end
  end
  return false
end

local function process_way(profile, way, result, relations)
  para.process_way(profile, way, result, relations)
  local highway = way:get_value_by_key('highway')
  local big = BIG[highway]
  if big then
    if way:get_value_by_key('oneway') == 'yes' then big = big + 1 end
    if result.forward_mode == mode.inaccessible and result.backward_mode == mode.inaccessible
        and has_separate_sidewalk(way) then
      result.forward_mode = mode.walking
      result.backward_mode = mode.walking
      result.forward_speed = profile.default_speed
      result.backward_speed = profile.default_speed
      result.name = way:get_value_by_key('name') or ''
    end
    result.forward_classes['trunk'] = result.forward_classes['trunk'] or has_separate_sidewalk(way)
    result.backward_classes['trunk'] = result.backward_classes['trunk'] or has_separate_sidewalk(way)
    result.highway_turn_classification = big
  elseif FOOTLIKE[highway] then
    result.highway_turn_classification = FOOT
  else
    result.highway_turn_classification = STREET
  end
end

local function is_big(leg) return leg.highway_turn_classification >= PRIMARY end
local function is_half(leg)
  return leg.highway_turn_classification == PRIMARY_HALF or leg.highway_turn_classification == TRUNK_HALF
end

local function biggest(legs)
  local found = nil
  for _, leg in ipairs(legs) do
    if is_big(leg) and (not found or leg.distance < found.distance) then found = leg end
  end
  return found
end

-- The spike prints the first turns at big roads, to show what process_turn sees.
local printed = 0
local function describe(turn, penalty)
  local function leg(l) return l.highway_turn_classification .. "/" .. math.floor(l.distance) .. "m" end
  local left, right = {}, {}
  for _, l in ipairs(turn.roads_on_the_left) do left[#left + 1] = leg(l) end
  for _, l in ipairs(turn.roads_on_the_right) do right[#right + 1] = leg(l) end
  print(string.format("cross-debug via=%s from=%s to=%s left={%s} right={%s} penalty=%s duration=%.1f",
    tostring(turn.via), leg(turn.source_road), leg(turn.target_road), table.concat(left, ","),
    table.concat(right, ","), tostring(penalty), turn.duration))
end

local function process_turn(profile, turn)
  para.process_turn(profile, turn)
  turn.weight = turn.duration
  if printed < 40 and (#turn.roads_on_the_left + #turn.roads_on_the_right) > 0 then
    local any = is_big(turn.source_road) or is_big(turn.target_road)
    for _, l in ipairs(turn.roads_on_the_left) do any = any or is_big(l) end
    for _, l in ipairs(turn.roads_on_the_right) do any = any or is_big(l) end
    if any then printed = printed + 1; describe(turn, "before") end
  end
  if turn.is_u_turn or is_big(turn.source_road) or is_big(turn.target_road) then return end
  local left, right = biggest(turn.roads_on_the_left), biggest(turn.roads_on_the_right)
  if not (left and right) then return end
  -- Crossing a big road on the ground: its legs lie on both sides of the walk.
  local penalty = CROSSING_SECONDS
  if is_half(left) and is_half(right) then penalty = penalty / 2 end
  -- At a junction: another street meets here, or the big road reaches one within 30 m.
  local at_junction = turn.source_road.highway_turn_classification == STREET
    or turn.target_road.highway_turn_classification == STREET
    or math.min(left.distance, right.distance) <= JUNCTION_METRES
  for _, legs in ipairs({ turn.roads_on_the_left, turn.roads_on_the_right }) do
    for _, leg in ipairs(legs) do
      if leg.highway_turn_classification == STREET then at_junction = true end
    end
  end
  if not at_junction then penalty = MID_BLOCK_SECONDS end
  turn.duration = turn.duration + penalty
  turn.weight = turn.duration
  if printed < 80 then printed = printed + 1; describe(turn, penalty) end
end

return {
  setup = para.setup,
  process_way = process_way,
  process_node = para.process_node,
  process_turn = process_turn,
  process_relation = para.process_relation,
}
