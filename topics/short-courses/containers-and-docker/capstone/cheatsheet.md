# Cheat Sheet

## What it is

| | Container | Virtual machine |
|---|---|---|
| Kernel | The computer's | Its own |
| Starts | With its program | By booting a system |
| A hole in the kernel | Reaches the others | Stays inside |

- **Namespaces** decide what it sees. **Cgroups** decide how much it may use.
- On a Mac, Docker Desktop keeps one Linux virtual machine for all containers.
- For strangers' code, or a coding agent's: a **microVM**.

## Building

- What changes most often goes last. The first change ends the cache.
- Deleting only hides. Use `.dockerignore`, or `RUN --mount=type=secret`.
- Two stages, and `COPY --from=build` takes only the result.
- `USER node`, so that it doesn't run as `root`.
- For most cloud servers: `--platform linux/amd64`.

## Connecting

| To reach | Use |
|---|---|
| Another service | Its name, as in `db` |
| Your Mac | `host.docker.internal` |
| The app, from your browser | A published port: `127.0.0.1:3000:3000` |

- Inside, listen on `0.0.0.0`.
- Wait with `condition: service_healthy`.

## What's gone, and when

| You do | Its own layer | The volume |
|---|---|---|
| Stop, then start | Stays | Stays |
| `docker compose down` | Gone | Stays |
| `docker compose down -v` | Gone | Gone |
