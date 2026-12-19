-- Spike only (.scratch/walking-router/README.md, PR 1). OSRM's stock foot profile, changed only
-- where the real profile (router/para-foot.lua, PR 2) will change what goes into the graph, so the
-- spike measures the graph we will ship:
--   - trunk roads are kept, as the class `trunk`, which every walk excludes (`exclude=trunk`);
--     kept so that PR 2's crossing rules can see them at a junction;
--   - roads closed to the public (access=private) are walkable; PR 2 adds their cost.
-- Not the rules themselves: no crossing costs, no cost on private roads.
api_version = 4

-- The stock profiles and their lib/ sit in /opt in OSRM's image.
package.path = '/opt/?.lua;' .. package.path

local foot = require('foot')

local TRUNK = { trunk = true, trunk_link = true }

local function setup()
  local profile = foot.setup()
  profile.speeds.highway.trunk = profile.default_speed
  profile.speeds.highway.trunk_link = profile.default_speed
  profile.access_tag_blacklist['private'] = nil
  profile.classes = Sequence { 'trunk' }
  profile.excludable = Sequence { Set { 'trunk' } }
  return profile
end

local function process_way(profile, way, result, relations)
  foot.process_way(profile, way, result, relations)
  if TRUNK[way:get_value_by_key('highway')] then
    result.forward_classes['trunk'] = true
    result.backward_classes['trunk'] = true
  end
end

return {
  setup = setup,
  process_way = process_way,
  process_node = foot.process_node,
  process_turn = foot.process_turn,
  process_relation = foot.process_relation,
}
