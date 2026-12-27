# Complete Docker Compose and HTTPS deployment

- STATUS: CLOSED
- PRIORITY: 40
- TAGS: deployment

## Closure Note

Docker Compose stack with Caddy HTTPS/WSS (`./start.sh` → `setup/compose.yaml`) rebuilt cleanly and verified healthy on 2026-12-27 (`api`, `db`, `frontend`, `worker` up; `/api/ready` and `/api/auth/session` return HTTP `200`). Physical two-computer LAN play and `setup/local-ca.crt` trust rehearsal remain tracked in `20261222-144741-eval-lan`.
