# Coastal detail and background budget — December 12, 2026

The player is confined to the real road, with the existing small gameplay zones.
Retain real map footprints/elevations, collision records, checkpoints and near
frontage. Spend fewer GPU resources on the scenery that cannot be approached.

- The unnamed buildings whose entire mapped footprint is conservatively beyond
  125 m from route samples use one untextured Lambert silhouette batch in each
  sector. Pitched roofs remain. Decorative roof trim, HVAC details and far
  shadows are omitted; named or authored landmarks keep their existing detail.
- Distant conifers and broadleaf trees beyond 185 m use the cheaper original
  three-dimensional silhouette when it reduces triangles; the transform, height,
  crown bounds and tint stay fixed. Near trees and all measured LiDAR canopy
  keep the authored look. No per-frame LOD switching or duplicate tree positions.
- Original baked coastal cloud cover, neutral daylight and closer atmospheric
  haze match the grey coastal character of the supplied drive frames without
  adding render passes or texture count. The combined two sky-atlas pixel counts
  decrease from 1,081,344 to 786,432; the moving high cloud overlay remains.
- The 04:40 frame shows the 7-Eleven/Petro-Canada pylon with Scotiabank below
  the left panel and Mid Island Liquor below the price strip. Reconstructed those
  from scratch in the same 512x256 atlas with no embedded photo pixels or stale
  displayed fuel price. Store dimensions and inaccessible elevations still
  require further reference matching.

## Verification

`node tools/check-building-detail-budget.mjs`: 8,097 placed buildings and
7,353 distant; source polygons and sampled collision-grid results identical.
Architectural triangles 438,870 -> 384,496 (12.4% fewer), shadow-caster triangles
437,568 -> 186,739 (57.3% fewer); architectural meshes 169 -> 166.
The static instance test verifies one copy of each transform and tint, with only
near trees casting/receiving shadows. Route, landmark, geography, road junction,
roadside grounding, frame pacing, restart and analytics checks passed.

Local headless Chrome 1000x620, deviceScaleFactor 1, at station 2730: ten sampled
render submissions (all passes, including reflections and shadows) averaged
13.720M -> 13.099M triangles (4.5% fewer), median 14.286M -> 12.586M.
Sampling includes different reflection/shadow update phases and is not a
controlled thermal or frame-rate benchmark. GPU texture count remained 41;
geometry count 327 -> 331, reflecting two additional shared backdrop geometries
and material batches. Local game autopilot with fixed-step simulation reached
the finish after 12,135 ticks, passed 8/8 gates, and restarted into a fresh race,
with no page or game-loop errors. All tests isolated and analytics disabled.

The visual is still a stylized real-world interpretation, not a photogrammetric
replica. The external production host timed out at the SSH handshake during the
read-only release check. This is a verified local change; no production release
or restart has taken place.

See [real daylight](real-daylight.md) for the subsequent local solar-clock and night load pass.
