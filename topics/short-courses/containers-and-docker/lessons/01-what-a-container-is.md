# 📍 Lesson 1 of 3 — What a Container Is

A container is an ordinary program with a private view of the computer. It sees its own files, its own network, and no other programs. You meet them in VS Code's Dev Containers, in GitHub Actions, and in most cloud services.

```bash
docker run --rm -it node:26-slim sh
```

This opens a shell in a container that has Node.js, even if your computer doesn't. Type `exit`, and the container is gone.

## One program, two views

```chalk
containers-views
```

Say `server.js` runs in a container. You and the program see different things:

| | You see | It sees |
|---|---|---|
| Its process number | 48213 | 1 |
| Other programs | All of them | None |
| Files | Your whole disk | What came with it |
| Port 3000 | Your computer's | A port 3000 of its own |

Linux does this with **namespaces**. Each one gives a process its own list of something: processes, files, or network connections. A second tool, **cgroups**, sets limits, such as 512 MB of memory. Without a limit, a container may use all there is.

## No second kernel

A **virtual machine** imitates hardware, and boots a whole operating system on it. A container boots nothing. Its programs use the **kernel** of the computer they run on, like your other programs do.

So a container starts about as fast as the program in it. GitHub Actions can give every test run a fresh PostgreSQL, and Kubernetes can add copies of a service while traffic grows.

It also means that "a Debian container" is only Debian's files. `uname -r` prints the version of the kernel, and on one computer every container gives the same answer.

## On a Mac, or on Windows

Linux containers need a Linux kernel. Docker Desktop runs one in a small virtual machine, and your containers share it. Apple's own `container` tool starts a small virtual machine for each.

The processor has to match, too. An image built on a Mac with an M-series chip is for `arm64`, and Google Cloud Run only takes `amd64`. This builds the right one:

```bash
docker build --platform linux/amd64 .
```

## How thick is the wall?

A hole in the shared kernel can be a way out of every container. For your own code, most teams accept that. Code from strangers needs more. AWS Lambda puts it into a **microVM**, a virtual machine so small that it boots in about an eighth of a second. Docker's sandboxes for coding agents do the same, because nobody knows beforehand what an agent will run.

Also watch who the program is. By default it's `root`, and on Linux that's the same `root` as outside. The official Node.js images come with a user named `node`, so add `USER node` to yours.

```quiz
title: Inside or outside?

# pick
A Linux server runs one container made from Debian and one made from Alpine. What does `uname -r` print in them?
- Two versions, one for each system | They bring different files, but neither brings a kernel.
* The server's kernel version, twice | There's only one kernel, and both use it.
- An error, since containers have no kernel | They have none of their own. They use the server's.

# order
From the thinnest wall to the thickest: what separates the two?
1. Two programs, started as usual
2. Two containers on one server
3. Two microVMs on one server
= Programs see each other. Containers don't, but they share a kernel. Each microVM has its own.

# pick
`server.js` has a memory leak, and its container was started without any limits. How far does it get?
- To 512 MB, the usual limit | There is no usual limit. You have to set one.
- To its fair share, and the others keep theirs | Nobody gets a share set aside.
* To the end of the computer's memory | Without a limit, it may use all there is.

# pick
An image from your M-series MacBook won't start on Cloud Run. On your Mac it's fine. What's the likely reason?
* It was built for another kind of processor | The Mac made an `arm64` image. Build it with `--platform linux/amd64`.
- Cloud Run doesn't have Node.js installed | It doesn't need to. Node.js is in the image.
- The kernels have different versions | Programs rarely notice that.
```
