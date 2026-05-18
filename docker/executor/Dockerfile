# syntax=docker/dockerfile:1.7
# ─────────────────────────────────────────────────────────────────────────────
# Sandbox image used to execute one user submission at a time.
#
# Hardening applied AT THIS LAYER (more is enforced at `docker run` time):
#   • no shell utilities beyond what comes with python:3.11-slim
#   • python is invoked with -I (isolated) and -B (no .pyc) by the host
#   • runs as USER 65534 (nobody / nogroup)
#   • $HOME = /tmp so libs that want to write a cache don't blow up on
#     a read-only root filesystem
# ─────────────────────────────────────────────────────────────────────────────

FROM python:3.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HOME=/tmp \
    MPLCONFIGDIR=/tmp

# Build deps removed after install — keep the runtime image as small as we can.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        gcc g++ libopenblas0 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt /tmp/requirements.txt
RUN pip install -r /tmp/requirements.txt \
    && apt-get purge -y gcc g++ \
    && apt-get autoremove -y \
    && rm /tmp/requirements.txt

# Run as nobody. /code is bind-mounted read-only at run time by the backend.
USER 65534:65534
WORKDIR /tmp

# Sanity defaults — the host overrides command with `python -I -B -u /code/.../code.py`.
CMD ["python", "-c", "print('cew-executor ready')"]
