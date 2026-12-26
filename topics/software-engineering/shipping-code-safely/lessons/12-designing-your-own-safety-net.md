# 📍 Lesson 12 of 12 — Designing Your Own Safety Net

**Recap:** You've met tests, reviews, automatic checks, gradual releases, and rollbacks. You could switch all of them on tomorrow. For a small project that would be a mistake, and this last lesson is about why.

## Definition & Framing

A **safety net** is the set of checks that you choose for one particular project. The right set depends on what could go wrong, how much it would hurt, and how much time you have.

Think about locks. A garden shed gets a padlock. A house gets a proper lock and maybe an alarm. A bank gets a vault, cameras, and guards. Nobody calls the shed careless. **The right lock depends on what's behind the door.** A vault door on a shed only makes it hard to reach the rake.

## Deep Explanation

### Why several thin layers beat one thick one

Every check has holes. Tests miss what you didn't think of. Reviewers get tired. Test sites have no real traffic. If you relied on just one of them, its holes would be your problem.

![The Swiss cheese model: hazards pass through holes in some layers and are stopped by others, and only one gets through all three (Wikimedia Commons, CC BY-SA 4.0, by BenAveling)](assets/wikimedia/swiss-cheese-model.svg)

> **How to read this diagram:** Each red line is something that could go wrong, moving from left to right. Each yellow slice is a check, and the holes are what it can't see. Most lines get through one slice and are stopped by the next. Only a line that meets a hole in **every** slice does any damage. This idea comes from the study of accidents, and it's used in aviation and in hospitals.

The holes have to be in **different places**, though. Three people who review the same change in the same way have the same holes. A test, a person, and a gradual release see different things, so together they stop far more.

### Start with the risks, not the tools

It's easy to begin with "Should we use this tool?" Begin with these questions instead:

1. **What is the worst thing that could happen here?** Lost data? Wrong charges? An ugly button for an hour?
2. **How likely is it?**
3. **How soon would we know?**
4. **How quickly could we undo it?**

A check is worth having if it makes one of those answers better. If you can't say which one, leave it out.

The last two questions are often the cheapest to improve. If you notice a problem in one minute and undo it in two, then a bug that gets through isn't a disaster. **Quick recovery makes up for a lot of missing prevention.**

### Three teams, three nets

**A recipe site that you run alone.** About 200 visitors a day. If it breaks, a friend tells you. The real risks are breaking a page that you didn't look at, being unable to undo a bad release, and losing everyone's saved recipes. So: a few good tests that run on every change, a one-step rollback, and backups that you've tried. There is no one to do a review, and a gradual release to 5% would be ten people.

**The online store.** Six developers and 3,000 orders a day. Now an hour of failed payments costs real money, and no single person knows all the rules. Add reviews, alerts, and gradual releases.

**A bank.** Hundreds of developers, and rules set by law. One wrong balance can make the news. Add a test site that's set up exactly like the real one, plus signed approvals and a record of who changed what and when. It's slower, on purpose.

| Check | Recipe site | Store | Bank |
|---|---|---|---|
| Tests that run on every change | Yes | Yes | Yes |
| One-step rollback | Yes | Yes | Yes |
| Backups you have restored | Yes | Yes | Yes |
| Review by a second person | – | Yes | Yes |
| Alerts when errors rise | – | Yes | Yes |
| Gradual releases | – | Yes | Yes |
| A test site like the real one | – | Not yet | Yes |
| Signed approvals and records | – | – | Yes |

Look at the top three rows. **Every** team needs those, whatever its size. The rollback and the backups are also among the cheapest things on the list.

### Build it one piece at a time

If your project has nothing today, don't try to add everything this week. This order gives you the most safety for the least work:

1. **Backups**, and restore one to prove that it works.
2. **A way back.** Practice a rollback once.
3. **One browser test** for the journey that matters most.
4. **CI** that runs it on every change, and a release that **waits** for it.
5. **Unit tests** for the rules as you touch them. Add one for every bug you fix, so that it can't come back.
6. **An alert** on the one number that matters most.
7. Then reviews, gradual releases, and the rest, as the team and the harm grow.

### Is it working?

Google's DORA research group has studied software teams for years. It looks at two things together: **speed** and **stability**. You can ask the same questions about any project:

- How often do we release?
- How long does a change take to go live?
- How many releases cause trouble?
- How long does it take us to recover?

Many people expect a trade-off, where faster means riskier. DORA's research keeps finding that the best teams do well at both. By now, you know why: small changes are easier to check, easier to understand, and easier to undo. The habits that make you safe are the same ones that make you quick.

And remove checks, too. If one hasn't caught anything in a year and everybody waits for it, it's costing you. A net that people climb around catches nothing.

### The whole course in one release

Here is the discount code one last time:

```diagram-flow
Small branch -> Tests from the rule -> A person reviews it -> CI must be green -> 5% of shoppers -> Everyone -> Old switch deleted
caption: Every step is simple. Together they are why nobody noticed anything on release day.
```

Ana buys her lamp and her mug, types `SAVE10`, and pays $46.80 with free shipping. She'll never know how many problems she didn't have. That's what success looks like in this work: a quiet evening.

## Interactive Sandbox Lab

```sandbox
type: ship-safety-net
title: Live Lab — Choose the Checks for Three Very Different Teams
prompt: Each team has its own risks and a limited amount of time. Switch on the checks that cover every risk without going over the budget.
```

## Real-World Code Snippet

This small script is one of the best returns on 25 lines that you'll find. Right after a release, it opens the most important pages and checks that they're really there. That is called a **smoke test**:

```js
// smoke.js   Run it after a release:  node smoke.js https://your-store.example
const site = process.argv[2];

const checks = [
  { path: '/', shows: 'Add to cart' },
  { path: '/checkout', shows: 'Discount code' },
];

let failed = false;
for (const { path, shows } of checks) {
  try {
    const response = await fetch(new URL(path, site), { signal: AbortSignal.timeout(10_000) });
    const page = await response.text();
    const ok = response.ok && page.includes(shows);
    console.log(ok ? 'ok    ' : 'BROKEN', path, response.status);
    failed ||= !ok;
  } catch (error) {
    console.log('BROKEN', path, error.message);
    failed = true;
  }
}
process.exitCode = failed ? 1 : 0; // anything but 0 tells the pipeline to stop
```

If the checkout is down, it prints this, and the pipeline turns red:

```text
ok     / 200
BROKEN /checkout 500
```

Notice that it looks for **words on the page**, not only for a page that loads. An error page also loads perfectly well. Put it at the end of your pipeline, straight after the release, and you'll know within seconds. That's a big step up from hearing about it from Ana.

## Gotchas / Common Misconceptions

- **"Big companies do it this way."** They have thousands of developers and a different set of risks. Copy the reasoning, not the list.
- **"We'll add tests when we have time."** You won't. Add one whenever you fix a bug, and after a year you'll have tests exactly where you needed them.
- **"Nothing has gone wrong, so we're fine."** Perhaps. Or perhaps nobody would notice. Break something on purpose, on the test site, and see who finds out.

## Active Recall Check

1. A friend runs a small recipe site alone and asks which checks to add first. What do you suggest, and what do you tell them to leave out?
2. Why are several imperfect checks better than one very thorough one? What has to be true for that to work?

## Model Answer

1. Start with **backups that have been restored once**, a **practiced rollback**, and a **few tests that run automatically** and must pass before a release. Leave out reviews by a second person, since there isn't one, and gradual releases, since 5% of 200 visitors is ten people and tells you almost nothing. Choose by what could really hurt this site.
2. Every check has **blind spots**. With several, a problem has to slip through all of them to do harm. That only works if the blind spots are in **different places**. A test, a person, and a gradual release see different things. Three reviews done in the same way would all miss the same problem.
