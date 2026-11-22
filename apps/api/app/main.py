from fastapi import FastAPI

from app.routers import health

app = FastAPI(title="Zero Change Trial API", version="0.1.0")
app.include_router(health.router, prefix="/api/v1")
# TODO: auth, garments, outfits, admin routers; CORS; rate limiting; RBAC deps
