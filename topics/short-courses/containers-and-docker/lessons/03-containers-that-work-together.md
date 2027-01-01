# 📍 Lesson 3 of 3 — Containers That Work Together

An app needs a database, often a cache, and lately a model server too. Each gets a container, and one file describes them all. This is `compose.yaml`:

```yaml
services:
  app:
    build: .
    ports:
      - "127.0.0.1:3000:3000"
    environment:
      PGHOST: db
      PGUSER: postgres
      PGPASSWORD: secret
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:18
    environment:
      POSTGRES_PASSWORD: secret
    volumes:
      - orders:/var/lib/postgresql
    healthcheck:
      test: pg_isready -U postgres
      interval: 2s
volumes:
  orders:
```

`docker compose up` starts both.

```chalk
containers-network
```

## Names instead of localhost

Every container has its own network, so in `app`, `localhost` is `app` itself. **Compose** connects the two, and there the name of a service is its address. That's why `PGHOST` is `db`.

Your computer has a name too. If Ollama runs on your Mac, a container finds it at `host.docker.internal:11434`.

## Ports let others in

From outside, nobody reaches a container until you **publish** a port. `3000:3000` means the port on your computer, then the one in the container. Leave out `127.0.0.1`, and everyone on your Wi-Fi can open the app.

The program inside has to listen on `0.0.0.0`, which means every address. Vite's dev server only listens on `localhost`. In a container it seems dead until you start it with `vite --host`.

## Volumes stay

A container's own layer goes when it's removed. A **volume** is kept apart from it. `docker compose down` removes both containers, and the orders are still there. With `down -v`, they're deleted as well.

Many guides mount `/var/lib/postgresql/data`. That's right up to PostgreSQL 17. From 18 on, leave out `/data`.

## Started isn't ready

By itself, `depends_on` waits until the database has started, and not until it answers. With a **health check**, Compose asks every two seconds, and starts `app` after the first good answer.

## The same image in the cloud

Compose runs on one computer. Cloud Run takes your image and starts as many containers as your visitors need. Kubernetes spreads them over many computers. Neither needs Docker for it. Images follow a standard, **OCI**, and Podman reads them as well.

Up there, a container can go at any time, with all it has written. Keep data in a database, and settings in environment variables. And be exact about versions: the **tag** `postgres:18` may be a newer image tomorrow. A **digest**, `@sha256:…`, always means the same one, and Dependabot can suggest updates.

```quiz
title: Why can't it connect?

# line
The app says that it can't reach the database. Which line is wrong?
| services:
|   app:
|     build: .
|     environment:
>       PGHOST: localhost
|       PGUSER: postgres
|   db:
|     image: postgres:18
= In `app`, `localhost` is `app`. The database is at `db`.

# pick
Vite runs in a container with `5173:5173`. The log looks fine, but your browser can't connect. What helps?
- Publishing another port | The port is open. Nobody listens behind it.
* Starting it with `vite --host` | It only listened to the container's own `localhost`.
- Installing Vite on your computer | Everything it needs is in the container.

# pick
A `compose.yaml` has a `db` service without `volumes`. You run `docker compose down`, and then `up`. Where are the orders?
- In the `postgres:18` image | An image never changes, whatever its containers write.
- Still in the database, as `down` only stops it | It also removes the container, with its layer.
* Out of reach, as the new database is empty | Only a volume with a name, such as `orders`, is used again.

# pick
Your app saves uploads in a folder next to its code. On your laptop that works. On Cloud Run, some are missing. Why?
* Each container has its own files, and loses them when it stops | Put uploads into a storage service that all of them share.
- Cloud Run only lets a container read files | It can write, but only into memory.
- The image is too old, and has to be built again | Uploads never get into the image.
```
