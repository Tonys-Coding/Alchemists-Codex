# 📍 Lesson 12 of 12 — Designing Your Own Safety Net

You now know many ways to catch a problem. Nobody uses them all everywhere. A page for your sports club needs less than a payment service. This lesson is about choosing.

## Layers with holes

Every check lets something through. Tests miss what nobody thought of. Reviewers miss what's hard to see. A test site misses what only real use shows.

Picture each check as a layer with holes. A problem gets through only where the holes of **all** the layers line up. That's why two different checks do so much more than two of the same kind: their holes are in different places.

If two layers were completely independent, you could multiply. Suppose each of them lets 40% through:

```js
const through = (...layers) =>
  layers.reduce((all, one) => all * one, 1);

console.log(through(0.4).toFixed(2));
// 0.40
console.log(through(0.4, 0.4).toFixed(2));
// 0.16
console.log(through(0.4, 0.4, 0.4).toFixed(2));
// 0.06
```

Real layers are never quite independent. If you misunderstood the task, the mistake is in your code, in your tests, and in your description. So choose layers that **don't share a blind spot**: a machine and a person, a rehearsal and real use.

## Time counts as much

A problem that gets through causes harm until it's noticed and undone. So harm has three factors, and you can work on each:

**harm = how many get through × how many people it reaches × how long it lasts**

| Makes this smaller | With |
|---|---|
| How many get through | Tests, review, CI, a test site |
| How many people it reaches | A gradual release, small changes |
| How long until you notice | Monitoring, a check after each release |
| How long until it's undone | Flags, quick rollback, tables that allow it |

Here's an example with 24 problems. Tests and review together stop 19 of them, and 5 get through. If it takes three hours to notice each one and an hour to undo it, that's 5 × 240 = 1,200 minutes of trouble. If both take 5 minutes, it's 5 × 10 = 50.

So getting faster can be worth more than a third or fourth check. In the lab, you put the layers in place, let the problems fall, and then make do with a limited budget.

```sandbox
type: ship-safety-net
```

## Begin with what could go wrong

Don't start from a list of tools. Write down what could happen, and ask four questions about each:

| Question | A wrong charge | A typo on the page |
|---|---|---|
| How bad is it? | Very | Hardly |
| How likely is it? | Whenever prices change | Often |
| How soon would we know? | Maybe never | Someone tells us |
| How quickly can we undo it? | Slowly: refunds | In a minute |

Then put your effort where the answers are worst. The wrong charge deserves tests at every limit, a second reader, and an alert. The typo deserves nothing at all.

Look for three things in particular, since they can't easily be undone: **money, lost data, and data that gets into the wrong hands**.

## How much is enough

| | A project of your own | A small team with customers | Money, health, or many people |
|---|---|---|---|
| **Tests** | The rules that matter | And the most important paths | And contracts, and hard cases |
| **Review** | Read your own diff the next day | One other person | Two for sensitive parts |
| **CI** | Tests on every push | Required before merging | And security checks |
| **Release** | All at once, small steps | Flags for risky parts | Gradual, with set limits |
| **If it breaks** | You can go back | Alerts, and going back is practiced | Someone on call, and restores are practiced |

Read it from left to right as something that grows. You can always add the next column when you need it.

## What to add first

If you have nothing yet, this order gives you the most for the least work:

1. **A way back.** Know how to return to the previous version, and try it once. It helps against every kind of problem.
2. **Backups**, restored once as a trial.
3. **Tests for the rules that would hurt the most**, and one test of the most important path.
4. **CI**, so that they run every time.
5. **A check right after each release.** The one below takes an hour to set up.
6. **A second reader.**
7. **Flags and gradual releases**, as soon as enough people use it.

## A check for right after the release

A **smoke test** looks at the live site and asks only one thing: is it working at all?

```js
// smoke.js: node smoke.js https://...
const site = process.argv[2];
const checks = [
  ['/', 'Add to cart'],
  ['/checkout', 'Discount code'],
];

async function works(path, text) {
  try {
    const signal = AbortSignal.timeout(10_000);
    const url = new URL(path, site);
    const answer = await fetch(url, { signal });
    const page = await answer.text();
    return answer.ok && page.includes(text);
  } catch {
    return false;
  }
}

for (const [path, text] of checks) {
  const ok = await works(path, text);
  console.log(ok ? 'ok    ' : 'BROKEN', path);
  if (!ok) process.exitCode = 1;
}
```

It looks for a text, too, because an error page can also arrive with the status 200. If it ends with 1, your pipeline can put the old version back by itself.

## Is it working?

These questions are used by many teams, and come from a long-running research program called DORA:

- **How often** do we release?
- **How long** does a change take from the first commit to the users?
- **How many** releases cause a problem?
- **How quickly** is that solved?

The first two are about speed, and the last two about safety. It would seem that you have to choose. The research has found again and again that teams that are good at one are usually good at the other. Small, frequent changes are quicker to check **and** easier to undo.

## Take things away, too

Every check costs time, for every change, for as long as it exists. Once or twice a year, go through them. When did it last find something? Would something else have found it? A check that nobody trusts, or that has only ever been in the way, makes the others weaker, because people get used to walking around it.

```quiz
title: Your own plan

# pick
You have good unit tests. Which addition closes the most new holes?
- Twice as many unit tests | They have the same blind spots as the ones you have.
* Someone else who reads the change | A person sees misunderstandings, which your tests share with your code.
- A second tool that runs the same tests | It runs the same questions a second time.

# guess
10 problems get through. Each takes 170 minutes to notice and 10 to undo. An alert notices within 5 minutes. How many minutes of trouble are left in total?
scale: 10 to 2000 log
unit: minutes
answer: 150
within: 1.5
= 10 × (5 + 10) = 150, and before it was 10 × 180 = 1,800. Nothing about the code got better.

# pick
You run a small shop alone and have no safety net at all. What comes first?
- A test for every function | That takes weeks, and until then you can't take anything back.
- Releasing to 1% of visitors first | With 30 visitors a day, 1% is nobody.
* A tested way to return to the previous version | It helps with every problem, including those you don't expect.

# pick
A smoke test loads a page and gets the status 200. Why does it also look for a text?
* The page can load and still show an error or nothing at all | The status only says that an answer came.
- To make sure that the page loads quickly | The time limit takes care of that.
- To check that the wording hasn't changed | It would be a nuisance if it failed for that. Choose a text that rarely changes.
```
