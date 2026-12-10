# Roadmap (7 Dec 2026 to 1 Mar 2027)

Final demo: early March 2027 (date not fixed). Progress is shown to the university in phases.

## Demo flow (the product)
Website catalogue -> customer selects a suit -> "Live AR Try-on" -> body calibration -> the 3D suit
is overlaid on the live camera video.

Suits are prepared and published by admins (Blender studio); customers only choose. Automatic
photo-to-suit generation is a stretch goal, not a demo requirement.

## Hardware plan
| Role | Machine | Notes |
|---|---|---|
| Development | Intel Pentium PC | ~8 fps pose on CPU: fine for coding, not for judging speed |
| Blender + API server | Friend PC, RTX 3070 | Runs docker (api, db, redis) and the Blender worker; exposed through a Cloudflare tunnel (camera needs HTTPS) |
| Demo | Friend PC, RTX 3060, Core i5 | Live tracking runs in this browser; benchmark `/?delegate=cpu` vs `/?delegate=gpu` |

## Phases
| Phase | Dates | Shown to the university |
|---|---|---|
| 1. Foundation | 7 to 21 Dec | Live pose + skeleton + torso box; API upload via `/docs`; Docker running; server PC reachable over HTTPS |
| 2. Real AR | 21 Dec to 18 Jan | Catalogue page, suit select, Live AR button, calibration, one real suit overlaid on the body |
| 3. Garment quality | 18 Jan to 8 Feb | 3 to 5 suits, sleeves follow the arms, shalwar, admin publish, offline demo mode |
| 4. Hardening | 8 Feb to 1 Mar | No new features: demo-PC testing, bug fixing, rehearsal, report |

Feature freeze on 8 Feb. Ramadan 2027 is expected to begin around that date (confirm by the moon
sighting), so assume slower progress afterwards.

## Scope (MoSCoW)
- Must: catalogue + suit select, calibration, kameez live AR, 3+ suits, offline demo mode, 24+ fps on the demo PC.
- Should: sleeves following the arms, shalwar, admin publish.
- Could: dupatta, photo-sheet automation (U2-Net reader), confidence display.
- Won't: size accuracy claims, real cloth physics.

## Biggest risk and its fallback
Fitting a rigged GLB to a moving body is the hardest part. Checkpoint on **4 Jan**: if the 3D fit is
not acceptable, switch to Plan B: 2.5D overlay of the RGBA garment cutouts (`kurta_front.png`
etc.) driven by the skeleton. Plan B needs no Blender and looks good from the front.

## Accuracy targets (initial, to be tuned on a test set)
| Metric | Measured by | Target |
|---|---|---|
| Mask quality | IoU against hand-labelled masks on 30 sheets | > 0.95 |
| Colour | Delta E 2000 between photo and render patches | < 5 |
| Print seams | Visual check on 10 sheets | 90% clean |
| Tracking jitter | Landmark movement while standing still | < 2 px |
| Speed | fps on a real mid-range phone and the demo PC | > 20 |

## Immediate actions
- Blender friend: export one rigged suit as GLB with its bone-name list and source photo by 14 Dec.
- Demo-PC friend: send the performance panel line for `/?delegate=cpu` and `/?delegate=gpu`.
- Developer: merge the API foundation; run Docker; prepare a 2-minute Phase 1 recording.
