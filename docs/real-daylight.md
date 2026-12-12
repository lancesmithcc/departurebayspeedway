# Departure Bay real daylight — December 12, 2026

The environment now uses the real instant in UTC and a fixed coordinate in
Departure Bay (49.210 N, 123.983 W). It does not infer location from visitors,
need a weather service, or depend on the visitor's time zone. The
[NOAA solar position approximation](https://gml.noaa.gov/grad/solcalc/solareqns.PDF)
calculates seasonal solar altitude and geographic azimuth. Sunset/sunrise use
the approximate -0.833-degree horizon (refraction and apparent solar radius);
cloud cover and atmospheric visibility remain artistic, not live weather.
The map's east=+X, north=-Z convention drives the actual sun disc and light.

At dusk, lighting, fog, sky and water transition toward a dark nocturnal
palette. An artistic low-level fill and the bike's road-only headlamp keep the
race readable. Existing roadside lamp lenses turn on in one merged, shadowless
mesh. The headlamp is a bounded emissive pool in the existing road and marking
shaders, not an additional scene-wide dynamic spotlight. The water shader's
existing reflection floor dims at night. Apocalypse transitions still blend
into the changing real daylight baseline; no second authority or stale reset.

## Performance

- Solar calculation at startup and once per minute, immediate resample when
  the clock moves backward; no network or standby timers.
- Existing sky/environment texture retained across transitions; no new sky
  render, PMREM regeneration, or texture allocations on each time change.
- Disable the sun's shadow pass below the horizon (including dark twilight).
- Existing mobile shadow budget retained, now mobile water reflection is 256
  instead of 512 pixels. Reflections slow farther from shore and at night;
  still use animated water.
- Night-only lamp lenses are a single static geometry/material, no lights or
  shadows per pole. The beam uses two small uniforms, updated only when dark
  or on a solar-state change. Existing pixel and frame pacing limits preserved.

## Verify

`node tools/check-solar-time.mjs` covers winter/summer rise/set, geographic
angles, leap years, monotonic twilight, backward/resume and reflection budgets.
Roadside, street, road-junction, building detail, static instance and frame
budget checks passed. In local isolated Chrome at the same viewpoint,
December 21 winter noon (17.36° solar elevation), dusk (-4.94°), and midnight
(-64.07°) all rendered correctly; lamps switched on, daylight shadows switched
off, water darkened, and nighttime beam illuminated the road. The same
environment texture UUID and 41 GPU texture count persisted throughout.
One geometry was uploaded when the lamp lenses first became visible.
Apocalypse ended during a simulated night-to-day change and restored 2.55
sun intensity and 0.45 environment intensity. No page or game-loop errors.

Eight sampled all-pass frame submissions at 1000x620 averaged 12.77M
daytime vs 8.61M nighttime triangles (about 33% less). Reflection/shadow
sampling phase affects these measurements; this is not a physical fan,
power, thermal or cross-device benchmark. The complete isolated game
autopilot passed 8/8 gates at 13,537 simulation ticks and restarted cleanly.

Changes are local and not yet deployed. The prior release host check timed out.

A December 12 winter reference check also agrees near sunrise and sunset (within 0.3° of the approximate apparent horizon); noon 17.75°. The same UTC instants returned byte-identical positions under UTC, America/Vancouver, America/Los_Angeles and Asia/Tokyo, independent of stale civil-time rules.

### Same-device sustained play check
Two fresh headless Chrome sessions on the same Mac, 1000x620 at DPR 1,
isolated local server, external requests blocked, actual `?demo` autopilot,
120 seconds recorded after a five-second gameplay warm-up. Baseline was local
HEAD `ab27962` with the fixed afternoon sky; candidate used the new real
solar clock at the Dec 12 noon instant. These are repeatable gameplay
samples, not identical simulation traces (traffic/route progress vary).

| Metric | Baseline | Candidate |
| --- | ---: | ---: |
| Frames submitted / 120 sec | 4,789 | 4,999 |
| Median interval | 23.70 ms | 23.00 ms |
| p95 interval | 30.00 ms | 27.80 ms |
| Mean submitted triangles including passes | 13.336M | 10.803M |
| Chrome renderer CPU time | 44.97 s | 39.94 s |
| Chrome GPU-process CPU time | 26.59 s | 25.12 s |
| Gates at end | 3 | 6 |
| Texture count at sampled end | 117 | 115 |

No page or game-loop errors in either run. Candidate submitted about 19%
fewer triangles per frame despite reaching farther down the course; p95
interval improved ~7%, and renderer CPU time fell ~11%. GPU-process CPU time
is not GPU utilization or power. This is meaningful evidence of a lighter
browser workload, but not a direct measurement of fan RPM, thermals, or
battery drain. Different route progress prevents a strict location-matched
comparison. Earlier fixed-view measurements complement this run.
