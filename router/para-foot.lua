-- Para's walking profile for OSRM (.scratch/walking-router/README.md, section 6; ADR 0018).
-- OSRM's own foot profile, with the owner's rules for big roads (trunk and primary):
--
--   - A walk never goes along a trunk road. Trunk roads stay in the graph only in the class
--     `trunk`, which every walk excludes (`exclude=trunk`, added by the walk Worker), so a junction
--     still sees them. A trunk or primary road whose sidewalks are drawn as their own ways joins
--     the class too: those sidewalks are the walk.
--   - Footbridges first: crossing a big road on the ground costs CROSSING_SECONDS, the time of
--     about 200 m of walking, so a footbridge or underpass that adds less wins. Each half of a dual
--     carriageway costs half. Stepping onto a big road's line and off it again within
--     JUNCTION_METRES costs half on and half off, so that crossing pays too. Where a path meets
--     one half of a dual carriageway between junctions (a footbridge's stairs), it costs the same.
--     Turning from one big road's line onto another's costs a crossing too.
--   - Never mid-block: a ground crossing with no street meeting it, no traffic signals and no
--     junction within JUNCTION_METRES costs MID_BLOCK_SECONDS, and so does a step onto and off a
--     single carriageway's line there. The walk Worker answers no walk
--     when a walk's weight is more than NO_WALK_SECONDS over its duration.
--   - Roads closed to the public (access=private) are walkable at a third of the speed, in the
--     weight only, so a walk uses them to leave a campus or a park it starts in.
--
-- The costs go in the weight only, so a walk's duration stays its walking time.
-- Built by scripts/router/build-graph.sh in OSRM's image, where the stock profiles sit in /opt.
api_version = 4

package.path = '/opt/?.lua;' .. package.path

local foot = require('foot')

-- What process_turn can know of each road at a junction (highway_turn_classification, 0-15).
local STREET, FOOT, PRIMARY, PRIMARY_HALF, TRUNK, TRUNK_HALF = 0, 1, 2, 3, 4, 5
local BIG = { trunk = TRUNK, trunk_link = TRUNK, primary = PRIMARY, primary_link = PRIMARY }
local NEVER_ALONG = { trunk = true, trunk_link = true }
local FOOTLIKE = {
  footway = true, path = true, steps = true, pedestrian = true, cycleway = true,
  corridor = true, platform = true, bridleway = true, track = true,
}
local SIDEWALK_KEYS = { 'sidewalk', 'sidewalk:both', 'sidewalk:left', 'sidewalk:right' }

local WALKING_SPEED_MS = 5 / 3.6
local CROSSING_SECONDS = 200 / WALKING_SPEED_MS
-- OSRM keeps a turn's weight in 16 bits of tenths of a second: at most about 54 minutes.
local MID_BLOCK_SECONDS = 3000
local JUNCTION_METRES = 30
-- A turn from one big road's line to another's of no more than this is the same road, drawn in two.
local SAME_ROAD_DEGREES = 45
local PRIVATE_SLOWER = 3

local function setup()
  local profile = foot.setup()
  -- Not 'duration': with it, OSRM copies a turn's duration over its weight, and the costs below
  -- live in the weight only.
  profile.properties.weight_name = 'routability'
  profile.speeds.highway.trunk = profile.default_speed
  profile.speeds.highway.trunk_link = profile.default_speed
  profile.access_tag_blacklist['private'] = nil
  profile.classes = Sequence { 'trunk' }
  profile.excludable = Sequence { Set { 'trunk' } }
  return profile
end

local function has_separate_sidewalk(way)
  for _, key in ipairs(SIDEWALK_KEYS) do
    if way:get_value_by_key(key) == 'separate' then return true end
  end
  return false
end

local function process_way(profile, way, result, relations)
  foot.process_way(profile, way, result, relations)
  local highway = way:get_value_by_key('highway')
  local big = BIG[highway]
  if not big then
    result.highway_turn_classification = FOOTLIKE[highway] and FOOT or STREET
  else
    local separate = has_separate_sidewalk(way)
    if separate and result.forward_mode == mode.inaccessible
        and result.backward_mode == mode.inaccessible then
      -- The stock profile drops it; keep it, never walked, so its junctions see it.
      result.forward_mode = mode.walking
      result.backward_mode = mode.walking
      result.forward_speed = profile.default_speed
      result.backward_speed = profile.default_speed
      result.name = way:get_value_by_key('name') or ''
    end
    if NEVER_ALONG[highway] or separate then
      result.forward_classes['trunk'] = true
      result.backward_classes['trunk'] = true
    end
    if way:get_value_by_key('oneway') == 'yes' then big = big + 1 end
    result.highway_turn_classification = big
  end
  -- The weight of a way is its walking time, three times that where it is private.
  local access = way:get_value_by_key('foot') or way:get_value_by_key('access')
  local slower = access == 'private' and PRIVATE_SLOWER or 1
  if result.forward_mode ~= mode.inaccessible and result.forward_speed > 0 then
    result.forward_rate = result.forward_speed / 3.6 / slower
  end
  if result.backward_mode ~= mode.inaccessible and result.backward_speed > 0 then
    result.backward_rate = result.backward_speed / 3.6 / slower
  end
end

local function process_node(profile, node, result, relations)
  foot.process_node(profile, node, result, relations)
  -- A crossing with its own signals counts as a junction (the owner, answer 7).
  if node:get_value_by_key('crossing') == 'traffic_signals'
      or node:get_value_by_key('crossing:signals') == 'yes' then
    result.traffic_lights = true
  end
end

local function is_big(leg) return leg.highway_turn_classification >= PRIMARY end
local function is_half(leg)
  local class = leg.highway_turn_classification
  return class == PRIMARY_HALF or class == TRUNK_HALF
end

local function nearest_big(legs)
  local found = nil
  for _, leg in ipairs(legs) do
    if is_big(leg) and (not found or leg.distance < found.distance) then found = leg end
  end
  return found
end

-- Another street meets here, or the crossing has its own signals.
local function is_junction(turn)
  if turn.has_traffic_light then return true end
  if turn.source_road.highway_turn_classification == STREET
      or turn.target_road.highway_turn_classification == STREET then
    return true
  end
  for _, legs in ipairs({ turn.roads_on_the_left, turn.roads_on_the_right }) do
    for _, leg in ipairs(legs) do
      if leg.highway_turn_classification == STREET then return true end
    end
  end
  return false
end

-- The cost of the big road this turn crosses, or 0.
local function crossing_cost(turn)
  if turn.is_u_turn then return 0 end
  local from_big, to_big = is_big(turn.source_road), is_big(turn.target_road)
  if not from_big and not to_big then
    -- Straight across: the big road's legs on both sides.
    local left, right = nearest_big(turn.roads_on_the_left), nearest_big(turn.roads_on_the_right)
    if not (left and right) then return 0 end
    local cost = CROSSING_SECONDS
    if is_half(left) and is_half(right) then cost = cost / 2 end
    -- Crosswalks are often mapped a few metres up a junction's arm.
    if is_junction(turn) or math.min(left.distance, right.distance) <= JUNCTION_METRES then
      return cost
    end
    return MID_BLOCK_SECONDS
  end
  if from_big and to_big then
    -- From one big road's line onto another's: a walk on a line may be on either kerb, as on the
    -- halves of España at Lacson, so it counts as a crossing at that junction. Footbridges first.
    if math.abs(turn.angle) <= SAME_ROAD_DEGREES then return 0 end
    if is_half(turn.source_road) and is_half(turn.target_road) then return CROSSING_SECONDS / 2 end
    return CROSSING_SECONDS
  end
  -- Onto or off a big road's line: half a crossing each, when the stretch on it is short.
  local on_big = to_big and turn.target_road or turn.source_road
  if on_big.distance > JUNCTION_METRES then return 0 end
  local cost = CROSSING_SECONDS / 2
  if is_half(on_big) then cost = cost / 2 end
  if is_junction(turn) then return cost end
  -- A path that meets one half of a dual carriageway between junctions reaches its kerb, or its
  -- median: a footbridge's stairs often land so (the Frassati Link Bridge over España). Stepping
  -- along that half to them is no crossing of the road. On a single carriageway it may be one.
  if is_half(on_big) then return cost end
  return MID_BLOCK_SECONDS / 2
end

local function process_turn(profile, turn)
  foot.process_turn(profile, turn)
  turn.weight = turn.duration + crossing_cost(turn)
end

return {
  setup = setup,
  process_way = process_way,
  process_node = process_node,
  process_turn = process_turn,
  process_relation = foot.process_relation,
}
