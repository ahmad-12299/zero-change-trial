# ADR 0001: Plain three.js (not R3F) for the try-on render loop
Status: accepted
Context: live camera + pose tracking needs a tight, allocation-free frame loop (NFR-01: 15 FPS, NFR-02: 150 ms).
Decision: engine/ is pure TypeScript around three.js; React only mounts a canvas. Pose inference runs in a Web Worker.
Consequences: more manual lifecycle code, but no React re-render cost in the hot path.
