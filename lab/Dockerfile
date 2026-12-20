# Optional runtime-family container; record actual versions and pin digests for archival runs.
FROM node:24-bookworm-slim AS node
FROM python:3.12-slim-bookworm
COPY --from=node /usr/local/bin/node /usr/local/bin/node
WORKDIR /research
COPY integrity-core.js ladder-core.js dynamics-core.js ./
COPY lab/reference.py lab/validate.py lab/model_compare.py lab/platform-adapter.cjs lab/run.py lab/
COPY lab/fixtures/ lab/fixtures/
ENV PYTHONDONTWRITEBYTECODE=1
ENTRYPOINT ["python","lab/run.py"]
CMD ["--help"]
