"""Consumes garment jobs from Redis and runs headless Blender.
Flow: pop job -> blender -b template.blend -P blender_scripts/build_garment.py
      -> export glTF (meshopt) -> notify API (status Ready for review / Failed).
"""
# TODO: implement job loop, timeouts, retries, structured logging
