-- Para's walking profile for OSRM (.scratch/walking-router/README.md, section 6; ADR 0018).
-- OSRM's own foot profile, with the owner's rules for big roads (trunk and primary):
--
--   - A walk never goes along a trunk road. Trunk roads stay in the graph only in the class
--     `trunk`, which every walk excludes (`exclude=trunk`, added by the walk Worker), so a junction
--     still sees them. So do a trunk or primary road whose sidewalks are drawn as their own ways
--     (those sidewalks are the walk) and a big road closed to people on foot (foot=no): crossing it
--     still costs.
--   - Footbridges first: crossing a big road on the ground costs CROSSING_SECONDS, the time of
--     about 200 m of walking, so a footbridge or underpass that adds less wins. Each half of a dual
--     carriageway costs half. Stepping onto a big road's line and off it again within
--     JUNCTION_METRES costs half on and half off, so that crossing pays too. Where a footbridge's
--     stairs (or an underpass) meet one half of a dual carriageway between junctions, it costs the
--     same. Turning from one big road's line onto another's costs a crossing too, and so does
--     going straight along one past another that lies on both sides of the walk.
--   - Never mid-block: a big road is crossed on the ground only at its crossing points, where a
--     street meets it within JUNCTION_METRES or it has signals. Anywhere else a crossing costs
--     MID_BLOCK_SECONDS; the walk Worker answers no walk when a walk's weight is more than
--     NO_WALK_SECONDS (1800) over its duration. So does a walk of more than about twelve crossings,
--     as each adds to its weight. A step onto or off a single carriageway's line there costs
--     MID_BLOCK_STEP_SECONDS (see there).
--   - Roads closed to the public (access=private) are walkable at a third of the speed, in the
--     weight only, so a walk uses them to leave a campus or a park it starts in.
--
-- The costs go in the weight only, so a walk's duration stays its walking time.
-- Which ways are halves and which nodes are crossing points is worked out from the whole map by
-- scripts/router/road-facts.mjs, as OSRM shows a profile one way or node at a time; the walk suite
-- judges walks by the same rules. Built by scripts/router/build-graph.sh in OSRM's image, where the
-- stock profiles sit in /opt and the graph's folder, with road-facts.txt, in /data.
api_version = 4

package.path = '/opt/?.lua;' .. package.path

local foot = require('foot')

local ROAD_FACTS = '/data/road-facts.txt'
-- What process_turn can know of each road at a junction (highway_turn_classification, 0-15).
local OTHER, STAIRS_OR_BRIDGE, PRIMARY, PRIMARY_HALF, TRUNK, TRUNK_HALF = 0, 1, 2, 3, 4, 5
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
-- Per turn, OSRM cannot tell a step back to the same kerb from one to the other kerb, so both pay
-- this. Two of them and a few crossings stay under NO_WALK_SECONDS, so a walk along a big road
-- between two paths that meet it mid-block is dear but never refused; the walk suite flags a
-- step across.
local MID_BLOCK_STEP_SECONDS = 600
local JUNCTION_METRES = 30
-- A turn from one big road's line to another's of no more than this is the same road, drawn in two.
local SAME_ROAD_DEGREES = 45
local PRIVATE_SLOWER = 3

local halves, crossing_points = {}, {}

local function read_road_facts(path)
  local file = io.open(path, 'r')
  if not file then error(path .. ' is missing: scripts/router/road-facts.mjs writes it') end
  for line in file:lines() do
    local kind, id = line:match('^(%a) (%d+)$')
    if kind == 'h' then halves[tonumber(id)] = true end
    if kind == 'c' then crossing_points[tonumber(id)] = true end
  end
  file:close()
end

local function setup()
  local profile = foot.setup()
  -- Not 'duration': with it, OSRM copies a turn's duration over its weight, and the costs below
  -- live in the weight only.
  profile.properties.weight_name = 'routability'
  -- Crossing points are marked as signals (process_node); they cost no walking time. Most are
  -- untagged junction nodes, which OSRM shows the profile only when asked.
  profile.properties.traffic_light_penalty = 0
  profile.properties.call_tagless_node_function = true
  profile.speeds.highway.trunk = profile.default_speed
  profile.speeds.highway.trunk_link = profile.default_speed
  profile.access_tag_blacklist['private'] = nil
  profile.classes = Sequence { 'trunk' }
  profile.excludable = Sequence { Set { 'trunk' } }
  read_road_facts(ROAD_FACTS)
  return profile
end

local function has_separate_sidewalk(way)
  for _, key in ipairs(SIDEWALK_KEYS) do
    if way:get_value_by_key(key) == 'separate' then return true end
  end
  return false
end

local function is_set(way, key)
  local value = way:get_value_by_key(key)
  return value ~= nil and value ~= 'no'
end

local function process_way(profile, way, result, relations)
  foot.process_way(profile, way, result, relations)
  local highway = way:get_value_by_key('highway')
  local big = BIG[highway]
  if not big then
    local is_link = highway == 'steps'
        or (FOOTLIKE[highway] and (is_set(way, 'bridge') or is_set(way, 'tunnel')))
    result.highway_turn_classification = is_link and STAIRS_OR_BRIDGE or OTHER
  else
    local separate = has_separate_sidewalk(way)
    local dropped = result.forward_mode == mode.inaccessible
        and result.backward_mode == mode.inaccessible
    if dropped then
      -- The stock profile drops it; keep it, never walked, so its junctions see it.
      result.forward_mode = mode.walking
      result.backward_mode = mode.walking
      result.forward_speed = profile.default_speed
      result.backward_speed = profile.default_speed
      result.name = way:get_value_by_key('name') or ''
    end
    if NEVER_ALONG[highway] or separate or dropped then
      result.forward_classes['trunk'] = true
      result.backward_classes['trunk'] = true
    end
    if halves[way:id()] then big = big + 1 end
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
  -- A crossing point (a junction, or a crossing with its own signals) reaches process_turn as
  -- turn.has_traffic_light.
  if crossing_points[node:id()] then result.traffic_lights = true end
end

local function is_big(leg) return leg.highway_turn_classification >= PRIMARY end
local function is_half(leg)
  local class = leg.highway_turn_classification
  return class == PRIMARY_HALF or class == TRUNK_HALF
end

local function first_big(legs)
  for _, leg in ipairs(legs) do
    if is_big(leg) then return leg end
  end
  return nil
end

local function is_crossing_point(turn) return turn.has_traffic_light end

-- The cost of a big road whose legs lie on both sides of the walk here, or 0. The walked road's
-- own other half, or a lane merging, lies on one side only.
local function across_cost(turn)
  local left, right = first_big(turn.roads_on_the_left), first_big(turn.roads_on_the_right)
  if not (left and right) then return 0 end
  if not is_crossing_point(turn) then return MID_BLOCK_SECONDS end
  if is_half(left) and is_half(right) then return CROSSING_SECONDS / 2 end
  return CROSSING_SECONDS
end

-- The cost of the big road this turn crosses, or 0.
local function crossing_cost(turn)
  if turn.is_u_turn then return 0 end
  local from_big, to_big = is_big(turn.source_road), is_big(turn.target_road)
  if not from_big and not to_big then return across_cost(turn) end
  if from_big and to_big then
    -- Along one road (drawn in pieces, or bending where no other street meets it), and across
    -- any big road it passes.
    if math.abs(turn.angle) <= SAME_ROAD_DEGREES or not is_crossing_point(turn) then
      return across_cost(turn)
    end
    -- From one big road's line onto another's: a walk on a line may be on either kerb, as on the
    -- halves of España at Lacson, so it counts as a crossing at that junction.
    if is_half(turn.source_road) and is_half(turn.target_road) then return CROSSING_SECONDS / 2 end
    return CROSSING_SECONDS
  end
  -- Onto or off a big road's line: half a crossing each, when the stretch on it is short.
  local on_big = to_big and turn.target_road or turn.source_road
  local off_road = to_big and turn.source_road or turn.target_road
  if on_big.distance > JUNCTION_METRES then return 0 end
  local cost = CROSSING_SECONDS / 2
  if is_half(on_big) then cost = cost / 2 end
  if is_crossing_point(turn) then return cost end
  -- A footbridge's stairs, or an underpass, that meet one half of a dual carriageway between
  -- junctions reach its kerb or its median (the Frassati Link Bridge over España). Stepping along
  -- that half to them is no crossing of the road.
  if is_half(on_big) and off_road.highway_turn_classification == STAIRS_OR_BRIDGE then
    return cost
  end
  return MID_BLOCK_STEP_SECONDS
end

local function process_turn(profile, turn)
  foot.process_turn(profile, turn)
  -- Set, not added to: foot.lua's 3000 for entering a way of restricted access is left out, as
  -- PRIVATE_SLOWER prices those ways instead, so a walk can leave a campus it starts in.
  turn.weight = turn.duration + crossing_cost(turn)
end

return {
  setup = setup,
  process_way = process_way,
  process_node = process_node,
  process_turn = process_turn,
  process_relation = foot.process_relation,
}
