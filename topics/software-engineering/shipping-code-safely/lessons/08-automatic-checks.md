# 📍 Lesson 8 of 12 — Automatic Checks (CI)

**Quick Recall (from Lessons 5–7):**
1. *What does 100% code coverage prove?* → Every line ran. It doesn't prove that anybody checked the results.
2. *Git merged two branches without a conflict. Is the result safe?* → Not for certain. Git compares text, not meaning.

**Recap:** You have tests and reviews. Both depend on people remembering. At six o'clock on a Friday, somebody will forget to run the tests. This lesson makes that impossible.

## Definition & Framing

**Continuous integration**, or CI, means that a machine checks every change automatically, as soon as you share it. The list of steps it runs is called a **pipeline**.

Think of the barrier at a train station. It doesn't matter who you are, how rushed you are, or how honest you look. It checks every ticket, every time, in the same way. **CI is that barrier for your main branch.** It never gets tired, and it never makes an exception for the boss.

## Deep Explanation

### What the machine actually does

When you push a commit, a service such as GitHub Actions or GitLab CI starts a **clean, empty computer** in the cloud. It then does what you would do by hand:

1. Download your code.
2. Install the packages it needs.
3. Run the checks.
4. Put a green check or a red cross on your pull request.
5. Throw the computer away.

"Clean and empty" is important. Your laptop has years of settings and leftovers. If your code depends on one of them, it works for you and nobody else. The empty computer finds that out right away.

### CI and CD

You'll see these two together as **CI/CD**:

- **Continuous integration:** every change is checked.
- **Continuous delivery:** every change that passes is **ready** to release, and a person presses the button.
- **Continuous deployment:** every change that passes is released **by itself**.

![Three changes move through a pipeline: the first fails its unit tests, the second fails a later test, and the third passes everything and is released (Wikimedia Commons, CC BY-SA 4.0, by Grégoire Détrez, original by Jez Humble)](assets/wikimedia/continuous-delivery.svg)

> **How to read this diagram:** Time runs from top to bottom, and each column is one stage. The first change fails at the unit tests, shown in red, and the answer goes straight back to the team. The second gets one stage further before it fails. The third passes everything and reaches the release. Notice how early the first one stopped. Nobody waited for the slow tests to learn that it was broken.

### Put the checks in a sensible order

A pipeline that takes 40 minutes will be ignored. Three ideas keep it quick:

**Quick checks first.** A linter takes ten seconds. Browser tests take minutes. If you made a typo, you want to hear about it in seconds.

**Run things side by side.** Unit tests and browser tests don't need each other. Give each one its own computer, and the wait is as long as the **slowest** one, not the sum of them all.

**Keep what doesn't change.** Downloading the same packages every time is a waste. A **cache** keeps them between runs.

Here are the numbers for our store. These are the same ones the lab uses:

| Setup | A good change is live after |
|---|---|
| One check after another, no cache | 5 min 40 s |
| With a cache | 5 min 5 s |
| Side by side | 4 min 10 s |
| Side by side, with a cache | 3 min 35 s |

### A red cross has to mean stop

This is the step that people miss. Running the checks is only half the job. **Something has to happen when they fail.** There are two gates to close:

1. **Before the merge.** Tell GitHub or GitLab that these checks are *required*. Then the merge button stays locked until they are green. On GitHub you'll find this under **rulesets** or branch protection.
2. **Before the release.** The release step has to **wait** for the checks. If it only waits for the build, a change with failing tests goes live, and the red cross appears a few minutes later, when it's too late.

That second mistake is surprisingly common, because everything looks right. The tests run. The site updates. Only nobody ever connected the two.

```diagram-compare
BAD: The release waits for the build | Tests run beside it | They fail | The broken change is already live
GOOD: The release waits for every check | Tests fail | The release never starts | Shoppers notice nothing
caption: The same tests and the same failure. The only difference is one line in the pipeline.
```

### Keep the main branch green

If `main` is broken, everyone who starts a new branch gets the broken version too. So a red `main` is the first thing to fix, before any new work. The quickest fix is usually to **undo** the change that broke it, and then sort it out calmly on a branch.

It works the other way, too. If `main` is red half the time because of flaky tests, nobody reacts to red any more. Lesson 5 is what makes this lesson work.

### The same idea in different tools

| Idea | GitHub Actions | GitLab CI |
|---|---|---|
| The file | A YAML file in `.github/workflows` | `.gitlab-ci.yml` |
| A group of steps on one computer | `job` | `job` |
| Wait for another job | `needs:` | `needs:`, or the order of `stages:` |
| Keep downloads | `cache` | `cache:` |
| Run for each pull request | `on: pull_request` | `rules:` with merge request pipelines |

Others, such as Jenkins, CircleCI, and Buildkite, use different words for the same few ideas.

## Interactive Sandbox Lab

```sandbox
type: ship-pipeline
title: Live Lab — Build a Pipeline That Stops Bad Changes
prompt: Send good and broken changes through your pipeline. First let a broken one go live, then stop it, and then make the whole thing quick enough that nobody wants to skip it.
```

## Real-World Code Snippet

This is a complete pipeline for GitHub Actions. It assumes that your project has scripts called `lint`, `test`, and `test:browser`:

```yaml
name: Checks

on:
  pull_request:          # every pull request
  push:
    branches: [main]     # and every change that lands on main

jobs:
  quick:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm     # keep downloaded packages between runs
      - run: npm ci      # install exactly the versions in the lock file
      - run: npm run lint
      - run: npm test

  browser:               # runs beside "quick", on its own computer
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
    needs: [quick, browser]                 # wait for both, and stop if either fails
    if: github.ref == 'refs/heads/main'     # never release from a pull request
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: ./scripts/release.sh
```

The most valuable line is `needs: [quick, browser]`. Delete it, and all three jobs start together, and the release no longer cares whether the tests pass.

Then open the repository's settings on GitHub and make `quick` and `browser` required, so that nobody can merge around them.

## Gotchas / Common Misconceptions

- **"We have CI, so broken code can't go live."** Only if the release waits for it. Check it once on purpose: open a pull request with a failing test, and make sure you're stopped.
- **A skipped job can count as a pass.** On GitHub, a job that is skipped by an `if:` reports success. So put a condition like that on the release, not on a check that you rely on.
- **Secrets in the pipeline file.** Passwords belong in the service's own secret store. Anything in the file can be read by everybody who can read the code.

## Active Recall Check

1. The tests run on every change, but a change with a failing test still went live. How is that possible, and what is the fix?
2. Your pipeline takes 20 minutes, and people have started to work around it. Name three ways to make it quicker without removing a check.

## Model Answer

1. The release **didn't wait for the tests**. It started beside them, or it waited only for the build. Make the release **depend on every check**, which is `needs:` on GitHub Actions. Also make the checks **required**, so that a red pull request can't be merged. Then prove it once, with a test that fails on purpose.
2. Run the **quick checks first**, so simple mistakes are reported in seconds. Run the checks **side by side** on separate computers, so you wait only for the slowest. Keep downloaded packages in a **cache**. After that, look at the slowest tests and see whether a smaller kind of test could catch the same bugs.
