# Performance and race engagement

## Client budget

Keep physics and input independent of the amount of visible geometry. Off-screen static trees are grouped by local area so each camera (including shadow and reflection passes) can skip whole groups. Cars keep their simulation slots and paint; only the live instances are sent to the renderer. The main drawing buffer is limited by both display pixel ratio and total pixels. Water reflections and shadows update less often than the visible frame; ambient/menu frames are capped below riding. Hidden tabs do no rendering or game simulation, only the multiplayer heartbeat. There is no change to track geometry, collision rules or rider controls.

Temporary sky GPU allocations are freed once the environment is baked. Packaged remote rider skeleton textures are released only when their owners leave, without disposing shared materials/geometry. Restart replaces a pending second intro cue rather than stacking cues. Audio fallback retains a single media element.

Developer checks: `node tools/check-frame-budget.mjs`, `node tools/check-static-instances.mjs`, `npm run check:traffic`, `npm run check:multiplayer`. A browser soak complements these but cannot guarantee the absence of every leak or predict mobile battery consumption.

## GA4: what the events mean

The existing public stream is `G-HR9RQXCV2F` (GA4 property 552951487). Events are sent only from the public site, not localhost, autoplay, QA views or privacy-opted-out browsers. They contain fixed names only, not player names, IDs, scores, inputs, or positions.

- `speedway_race_start`: the rider actually entered an admitted race. Title views, name prompts and waiting-in-line are not starts.
- `speedway_checkpoint_1` through `speedway_checkpoint_8`: reached that checkpoint, at most once per run.
- `speedway_ride_30s` and `speedway_ride_120s`: roughly 30 and 120 cumulative seconds of visible, moving play. Paused, idle, and crashed time does not count.
- `speedway_race_finish`: the finish triggered, once per run. `speedway_race_replay`: the first real start after a prior finish in the same page.

In GA4, compare event counts over the same period or make an Exploration from start → checkpoints → finish. Aggregate finish/start is a rough run completion ratio, not the fraction of unique people. Some racers block analytics, and reloads start new in-memory state. Counts begin at deployment; they do not backfill past races. Do not infer abandonment solely from unload events. Use Realtime for a quick arrival check, and standard reports for accumulated counts. A live public test must be labeled as test/demo traffic; the normal local automated tests use a fake sender.
