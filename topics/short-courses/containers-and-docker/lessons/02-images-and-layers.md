# 📍 Lesson 2 of 3 — Images and Layers

An **image** is what a container starts from: files, and a note of which program to run. A **Dockerfile** says how to build it. This one packs a small web app:

```dockerfile
FROM node:26-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
CMD ["node", "server.js"]
```

`FROM` begins with an image that others have built, here one from Docker Hub.

## Only what changed

Every line that changes files adds a **layer**. It holds the difference from the layers below, and nothing else.

```chalk
containers-stack
```

A container looks down through the stack. If two layers have the same file, it reads the upper one.

Once built, a layer never changes, so images can share it. If ten of your apps begin with `node:26-slim`, its layers are on your disk once.

## The first change ends the cache

Docker keeps the layers it has built. In the next build it takes a layer from this **cache** if the line is the same, the files it copies are the same, and everything below came from the cache too. From the first change on, it builds everything again.

That's why `package*.json` is copied first. You edit your code all day, and your list of packages once in a while. With `COPY . .` above `npm ci`, every edit would install all packages again.

GitHub Actions starts each job on an empty machine. Unless your workflow saves the cache, every build there is a first build.

## Deleting only hides

`RUN rm .env` adds a layer that says "not here". The file stays in the layer below, and anyone who has the image can read it. So keep it out: what you list in `.dockerignore` is never copied. A key that only the build needs comes in with `RUN --mount=type=secret`, which leaves nothing behind.

Size works the same way. Cleaning up in a later line saves nothing, but a **multi-stage build** does:

```dockerfile
FROM node:26 AS build
# install, compile TypeScript
FROM node:26-slim
COPY --from=build /app/dist ./dist
```

Only the last stage becomes your image. The compiler stays behind.

## One layer you can write on

A container gets a thin layer of its own on top. When it changes a file, the file is copied up there first. That's **copy-on-write**, and it's why fifty containers need little more disk space than one. Remove the container, and its layer goes too.

Build an image, look through its layers, and run it:

```sandbox
type: containers-layers
```

```quiz
title: What does the next build do?

# pick
A Dockerfile has `COPY . .` and then `RUN npm ci`. You fix a typo in `README.md` and build again. What happens?
- Nothing, since a README isn't code | `COPY . .` copies it all the same, so that layer is new.
- Only the README is copied | That's the first step. Everything above it is built again, too.
* All packages are installed again | `COPY . .` has changed, and that ends the cache.

# order
The same idea in Python. Which order makes a change in your code cheap?
1. `FROM python:3.14-slim`
2. `COPY requirements.txt .`
3. `RUN pip install -r requirements.txt`
4. `COPY . .`
= What changes most often goes last, and everything before it comes from the cache.

# pick
Version 1 of your public image has an API key in `.env`. Version 2 adds `RUN rm .env`. What now?
- Nothing more, since version 2 is clean | Its lower layers still have the file.
* Get a new key, and keep `.env` out of the build | Everyone with either version can read the old one.
- Ask people to update to version 2 | They would download the same layer again.

# pick
Containers A and B run from one image. A changes `menu.json`, is removed, and a new container takes its place. What do B and the new one read?
* Both read the original | The change was in A's own layer, and that's gone.
- B reads the original, and the new one the change | The new one gets an empty layer, not A's.
- Both read the change | A never touched the image, only its own copy.
```
