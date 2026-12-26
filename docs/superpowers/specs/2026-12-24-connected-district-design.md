# Connected district and shopping mall (SWIM FSD)

## Intent
Henry wants the AP3 map to be larger, interconnected and not entirely highway. Parking should take place at a real shopping mall that the player can drive to, rather than requiring the separate exercise reset.

## Approach
Extend the current rendered and physical navigation world, preserving the tested highway/ramp geometry through its existing destinations. Build a compact fictional district with two arrivals connected by a cross street, two north/south streets, an additional cross street for a loop, and an actual mall driveway and parking aisle with retail facade. Reuse the real sensor-driven parking system and physical traffic actors. A separate loading-based city scene or a purely decorative map would fail the continuous-drive requirement; a full replacement engine/real Atlanta map would put the existing verified highway tests at risk.

AP3 remains historically highway-oriented. On local roads the driver takes over, the map may show manual directions, and Autopark/Summon can be explicitly selected only when the mapped mall lot is reached. Do not use precise world pose, known parking stall IDs, actors, or path geometry to steer or park. The coarse virtual GNSS map-matching transducer can report a road/parking-zone category; rendering and simulation may use exact world geometry, but only actual camera/sonar/ego signals may control the vehicle. No automatic transition that teleports or resets the vehicle. The old parking exercise can remain as a clearly separate test option.

## Initial district design
- Keep original controlled-access paths and existing Downtown arrival semantics. Beyond both existing arrivals, connect local approaches to a cross street around station 1830m. Continue the east and west local streets north, connect them again at a second cross street, and add a real mall access street to a perpendicular/parallel lot farther east.
- Use physically overlapping road polygons, not merely a connected-looking SVG. All lane paint, curb/rail boundaries, parked vehicles and building footprint come from the same world layout. Avoid colliders across actual entrances, inconsistent coordinates, and decorative obstacles in drivable space.
- Keep the mall driveway northbound approach open from the entrance; the parking aisle uses the existing 3m by 5.7m perpendicular bays and 7m parallel bays, real parked neighbors and a genuine clear gap. Preserve geometry scale. Use visible mall building facade and entrance signage; do not put branding inside perception inputs as a shortcut.
- Extend the destination selector and mini/full map; use actual graph topology with at least two district approaches, local road labels/turns and a Mall destination; tell the driver when manual control begins. Existing map destination-only reroutes retain the drive; explicit new drive resets only.
- QA: prove physical highway continuity, connected local road traversals and no teleport, park in lot from an actual manual arrival under camera/sonar, repeat varied starting distances and verify old AP1/AP2 and traditional SWIM unchanged. Development only until verified. No public AP3 release implied.
