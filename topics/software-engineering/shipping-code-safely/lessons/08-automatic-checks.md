# 📍 Lesson 8 of 12 — Automatic Checks (CI)

Tests only help if they run. People forget, and everyone's computer is a little different. So a server runs them, for every change, in the same way each time. This is **continuous integration**, or CI.

## A clean computer for every run

For each run, the service starts an empty computer, fetches your code, installs what it needs, and runs your commands. Afterward the computer is thrown away.

That's slower than on your laptop, and it's also the point. If it works there, it doesn't depend on something that only you have: a file you never committed, a newer version of Node, or a setting from two years ago.

## The words

```diagram-flow
Trigger: a push or a pull request -> Workflow: the whole recipe -> Job: runs on its own computer -> Step: one command
caption: One trigger starts a workflow. It has jobs, and each job has steps
```

A **step** passes if its command ends with the code 0. Test runners and linters end with another number when they find something. That number is all the service needs to know, so any program can be a check.

## A recipe

This file is for GitHub Actions. It goes in `.github/workflows/checks.yml`:

```yaml
name: Checks
on:
  pull_request:
  push:
    branches: [main]

jobs:
  quick:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm test

  browser:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run test:browser

  release:
    needs: [quick, browser]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: ./scripts/release.sh
```

- `on` is the trigger: every pull request, and every change on `main`.
- `quick` and `browser` don't wait for each other. They run **at the same time**, on two computers.
- `npm ci` installs exactly the versions in the lock file, so that every run uses the same ones.
- `cache: npm` keeps downloaded packages for the next run.
- `needs` makes `release` wait until both have **passed**.
- `if` keeps a pull request from releasing anything.

## Make it fast

If a check takes 20 minutes, people start something else and forget about it. So the time matters. Two things save most of it: running jobs side by side, and not downloading everything again for each run.

Here are the same jobs in three arrangements. Installing takes 40 seconds, or 5 with a cache. Linting takes 10, unit tests 25, browser tests 150, the build 30, and the release another 30:

| Arrangement | Until it's released |
|---|---|
| One after another, on one computer | 4:45 |
| On three computers, side by side | 3:40 |
| Side by side, with a cache | 3:05 |

Adding more computers won't get you below that. The browser tests alone take 2:30, and everything waits for them. The longest chain of steps that have to wait for each other is the **critical path**. To get faster, you have to shorten that, for example by splitting the browser tests into two halves.

Speed also means **finding out early**. Within one job, put the quickest check first. A typing mistake should stop the run after 10 seconds, and not after three minutes.

In the lab, you arrange the jobs yourself and send changes through.

```sandbox
type: ship-pipeline
```

## Two gates

Checks that nobody has to obey are decoration. There are two places where they need to be able to say no:

1. **Before merging.** In the settings of the repository, mark the checks as required for `main`. Then the merge button stays locked until they're green.
2. **Before releasing.** `needs` lists the jobs that must pass first. A job that's missing from the list isn't waited for, and the release goes out while it's still running, or although it failed.

Watch out for skipped jobs. On GitHub, a job that's skipped because of its `if` reports success. So a required check that never ran can look like one that passed.

## When main is red

If `main` is broken, everyone who starts from it is stuck, and any new failure hides behind the old one. So it comes before other work. The quickest repair is usually to take the last change back, and to look for the cause in peace.

## CI, delivery, deployment

| Name | What's automatic |
|---|---|
| **Continuous integration** | Every change is merged often and checked |
| **Continuous delivery** | And is then ready to release. A person presses the button |
| **Continuous deployment** | And is released without anyone pressing anything |

Each builds on the one before. The last one only works if you trust your checks.

## Other services

The ideas are the same everywhere, and only the names differ:

| GitHub Actions | GitLab CI/CD |
|---|---|
| Workflow | Pipeline |
| Job | Job |
| Step | A line in `script` |
| `.github/workflows/*.yml` | `.gitlab-ci.yml` |

```quiz
title: Before it gets through

# pick
The tests pass on your laptop and fail in CI: "Cannot find module './tax.js'". What's the likely cause?
- The CI computer is too slow | A missing file has nothing to do with speed.
* You never committed the file | Your laptop has it. The clean computer only gets what's in Git.
- CI uses a different test runner | It runs the same command as you do.

# guess
Three jobs run side by side and take 60, 90, and 200 seconds. Then the release takes 30. When is it done?
scale: 0 to 400
unit: seconds
answer: 230
within: 25
= The release waits for the slowest of the three: 200 + 30. The other two make no difference.

# pick
`release` has `needs: [build]`. The tests run side by side with the build, and they fail. What happens?
- The release stops, because the run is red | Only the jobs in `needs` can hold it back.
- The tests run again before the release | Nothing in the file says so.
* The release goes out if the build passed | It never waited for the tests.

# pick
You have a linter (10 seconds), unit tests (25), and browser tests (150) in a single job. In which order do they run best?
* From the quickest to the slowest | Simple mistakes are reported within seconds.
- From the slowest to the quickest | A typing mistake would only show up after three minutes.
- It doesn't matter, since all must pass | For a green run, no. For a red one, it decides how long you wait.
```
