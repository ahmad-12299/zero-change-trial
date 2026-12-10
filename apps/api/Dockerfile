FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
# The shared garments volume inherits this ownership on first mount, so the non-root user can write.
RUN useradd -m app && mkdir -p /data/garments && chown app:app /data/garments
WORKDIR /srv
COPY pyproject.toml .
RUN pip install --no-cache-dir .
COPY . .
USER app
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
