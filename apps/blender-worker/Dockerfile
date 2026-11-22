FROM python:3.12-slim
# TODO: install pinned Blender build (5.x) and run as non-root user
RUN useradd -m worker
WORKDIR /srv
COPY . .
USER worker
CMD ["python", "worker.py"]
