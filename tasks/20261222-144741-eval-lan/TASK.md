# Rehearse two-computer LAN multiplayer and local CA trust

- STATUS: OPEN
- PRIORITY: 20
- TAGS: ready,kind-test,deployment

## Goal

Complete the physical two-computer LAN multiplayer rehearsal, local CA certificate trust check, and clean-clone single-command startup needed for **Remote Players (2 pts)** and mandatory HTTPS/WSS evaluation (complements `20261021-155810-docker`).

## Evidence / Context

- `setup/local-ca.crt` is not currently exported on disk (`README.md` trust instructions).
- Software-level real-time broadcast, offline drop/reconnect, reload recovery, and `api`/`worker` restart persistence passed in Mission 19 (`20261222-164217`).
- Remaining open `DOC_TODO`s: `README_LAN_ACCEPTANCE`, `README_EVALUATION_TLS`, `OVERVIEW_LOCAL_TLS`, `OVERVIEW_RELEASE_VERIFICATION`.

## Acceptance Criteria

- Export `setup/local-ca.crt` and verify `curl --cacert setup/local-ca.crt https://<HOST>:8443/api/ready` succeeds with zero TLS warnings.
- Trust the CA on every evaluation machine and open `https://<HOST-LAN-IP>:8443` in Chrome with no certificate bypasses.
- Complete a live 3+ player round across at least two separate computers, including one disconnect/reconnect and one `docker compose pause/unpause worker` scoring check.
- Rehearse cloning into a fresh directory, configuring `.env`, and running `./start.sh` once.
