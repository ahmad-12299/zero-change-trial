# Garment pipeline contract (DRAFT v0.1)

Status: **draft for review**. The API side below is implemented and tested. The worker side
(photos -> mask -> measurements -> Blender -> GLB) is the Blender-worker owner's to confirm or change.
Anything marked *OPEN* needs a decision.

## Flow

1. Admin uploads photos: `POST /api/v1/garments` (multipart). API validates, stores the photos,
   creates a `garment` (status `uploaded`) and a `job` (status `queued`), then pushes the job id
   onto the Redis list `zct:jobs`.
2. Worker pops the id (`BRPOP zct:jobs`) and calls `POST /api/v1/internal/jobs/{id}/start`.
   The response lists the photo paths (relative to the shared volume). Garment -> `processing`.
3. Worker produces a GLB and writes it to the shared volume at `<garment_id>/<name>.glb`.
4. Worker calls `POST /api/v1/internal/jobs/{id}/complete` with the GLB path and the result JSON,
   or `.../fail` with an error code. Garment -> `ready_for_review` or `failed`.
5. A human reviews the preview and publishes (publishing is not built yet).

Job states: `queued -> running -> succeeded | failed` (`queued -> failed` if the queue is down).
Every other transition returns 409.

## Input

Multipart fields: `name` (1-120 chars), `category` (`female_kameez`, `female_shalwar`,
`female_dupatta`, `male_kameez`, `male_shalwar`), photos `front` and `back` (required),
`left` and `right` (optional).

Photo rules (enforced by sniffing the bytes, not the file name): JPEG, PNG or WebP; at most 10 MB;
short side at least 512 px; at most 40 megapixels. Files land at
`<garment_id>/photo_<view>.<ext>` on the shared volume.

*OPEN:* background requirement (plain wall? any?), dupatta needs which views, expected garment
framing (full garment visible?).

## Output (worker -> API on `complete`)

```json
{
  "glb_path": "<garment_id>/garment.glb",
  "result": {
    "measurements_cm": {"chest": 52.0, "length": 98.5},
    "confidence": {"chest": 0.92, "hem": 0.55},
    "overall_confidence": 0.74,
    "lowest_confidence_region": "hem",
    "warnings": ["hem partly hidden in the back photo"]
  }
}
```

Rules: `glb_path` must start with the garment id, end in `.glb` and exist on the volume; all
confidences are 0..1; `lowest_confidence_region` must be a key of `confidence`; measurements are
positive centimetres.

*OPEN:* which measurement names exist per category; how centimetres are derived from photos
without a reference object (template scale?); one GLB per garment or one per part (dupatta is
a separate cloth).

## Errors (worker -> API on `fail`)

`background_unclear`, `garment_not_fully_visible`, `photo_too_small`, `template_missing`,
`timeout`, `internal` (plus `queue_unavailable`, set by the API itself). *OPEN:* add or rename.

## Limits and non-goals (v1)

- Photos give a visual preview, not exact tailoring measurements.
- Hidden regions are estimated; the confidence values must say so honestly.
- Target: result within 2 minutes per garment. *OPEN:* timeout and retry policy (API currently
  has no automatic retry).

## Auth (interim)

Admin routes need `Authorization: Bearer $ADMIN_API_TOKEN`; worker routes need
`Bearer $WORKER_API_TOKEN`. An unset token disables its routes. Real users, roles and JWT come later.
