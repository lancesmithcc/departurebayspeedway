# Departure Bay Road: building-by-building references

The 3,010 local drive frames supplement the existing City of Nanaimo and
OpenStreetMap footprint data. Frame time is not distance. Match a building by
a visible junction or landmark, the side of the road, and its position relative
to adjacent footprints. Treat a frontage screened by trees or seen only edge-on
as unverified, and leave its mapped mass in place. Photos remain local and are
not copied into the game or a public commit.

| Status | Location | Evidence | What the game represents |
| --- | --- | --- | --- |
| Matched | Departure Bay Baptist Church, opposite Neyland Road | 02:12–02:18; named mapped shape | Two hall wings, shallow charcoal roof forms, light walls, grey base, clerestory and trimmed glass. Hidden elevations, pitch and openings are approximations. The fictional lawn party is beside the hall, not inside its footprint. |
| Matched | House on the southeast corner at Neyland Road | 02:09–02:12; street-name blade, southeast lot, City footprint 14465 | Grey-green siding, broad picture window, pale trim and recessed entrance. The other sides are not confirmed. |
| Matched sign only | 7-Eleven / Petro-Canada near Bay Street | 04:39–04:41; opposite the beach portal | Two adjacent sign panels and short price strip. Existing store and canopy are still approximate. |
| Earlier landmark matches | Opening apartment, Rosedale Manor, Subway / grocery, three schools, Legasea and Seaside Place | See [whole-route reference pass](route-reference-pass.md) | Individual landmarks, not proof of all adjoining façades. |
| Not individually matched | Other residential or outbuilding façades | Mapped footprints; many obscured or outside frame | Keep the existing mapped volume and procedural exterior. Add a reference override only after identification. |

No route control points or checkpoint positions were changed. The updated
church is merged into six material batches, and the sign reuses one smaller
texture in place of the old one. `node tools/check-street-landmarks.mjs` checks
the replacement and collision footprint, the documented residential match,
and that the adjusted lawn and driveway are clear of nearby mapped buildings.
