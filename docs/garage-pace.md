# Garage pace, December 23

The garage roster is tuned for arcade play, not OEM performance. All non-911 drive profiles get more torque and power, with different limits by car. The 911, ordinary traffic plans, suspension, steering, service brakes, and EV regen are unchanged. Power upgrades still multiply stock torque and power. Group and Pursuit AI have separate controllers; the Charger figures here apply when the player drives it.

Measurements use the actual Rapier chassis on the same dry, flat surface, with no traffic and no upgrades. Reproduce with `node tools/measure-car-pace.mjs`. Baseline: `919f591`. These are controlled comparisons, not in-traffic top speeds.

| Vehicle | 0–60 mph (s) | Distance from rest in 20 s (m) | After 6 s from 50 mph |
|---|---:|---:|---:|
| 911 Turbo | 2.62 → 2.62 | 1161.3 → 1161.3 | 137.5 → 137.5 mph |
| BMW i3 | 6.87 → 5.18 | 578.7 → 724.7 | 78.1 → 93.8 mph |
| Mustang | 3.42 → 3.02 | 875.5 → 1000.8 | 105.0 → 118.7 mph |
| Kestrel GT | 2.25 → 2.12 | 1203.4 → 1276.8 | 138.5 → 146.3 mph |
| Model 3 | 4.78 → 3.90 | 704.2 → 831.7 | 88.2 → 102.0 mph |
| CR-V | 12.58 → 8.13 | 420.1 → 580.0 | 71.7 → 84.6 mph |
| Defender | 7.87 → 6.12 | 587.6 → 710.3 | 84.8 → 95.7 mph |
| Heavy truck | not within 20 s → 14.05 | 305.6 → 387.7 | 58.3 → 64.7 mph |
| GSP Charger | 6.27 → 3.70 | 672.1 → 964.5 | 91.1 → 117.8 mph |
