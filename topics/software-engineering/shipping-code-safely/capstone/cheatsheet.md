# Cheat Sheet

The twelve lessons in short, for when you need them in the middle of your work.

## Tests

| Question | Answer |
|---|---|
| Which inputs? | One ordinary value, both sides of every limit, amounts that need rounding, and nonsense |
| What result do I expect? | The one you worked out from the rule, never the one the code printed |
| Is the test any good? | Break the code on purpose. It should turn red |
| Which size? | The smallest one that could notice this mistake |
| What do I replace? | Only what you don't control: payments, email, the clock |
| Is the stand-in honest? | Ask it and the real service the same questions |
| How long do I wait? | Until it's there, with a generous limit. Never a fixed time |
| It fails now and then | Look for time, leftovers, or order. It might be a real bug |

**Unit** tests take about a millisecond and point at the cause. **Integration** tests find what goes wrong between pieces. **Browser** tests show that everything is connected.

## Working together

- **Commit** when one small thing works. The message says **why**.
- **A branch** lives for a day or two, and gets the newest `main` often.
- **A pull request** does one thing, in under about 400 lines. The app works after every merge.
- **No conflict** only means that no piece of text was changed in two ways. Run the tests on the merged code.
- **In a review**, read the description first, then the tests, then the heart of the change.
- **Follow every value back** to where it came from. If that's the browser, check it on the server.
- **Say how serious a comment is:** must fix, suggestion, question, nit, or praise.

## Automatic checks

1. Quickest check first.
2. Jobs side by side, with a cache.
3. Required before merging.
4. The release lists **every** check in `needs`.
5. If `main` is red, that comes before everything else.

## Releasing

| Share | Look for |
|---|---|
| 1% | Crashes and errors. A few dozen people are enough |
| 5 to 25% | Do people still finish? That takes several hundred |
| 100% | Watch for another day, then delete the flag |

At 60%, luck alone explains about 21 points with 20 people, 10 with 100, 4 with 500, and 2 with 2,000.

## When it breaks

```diagram-flow
Turn off the flag: seconds -> Roll back: minutes -> Fix forward: half an hour or more -> Restore a backup: hours
caption: Take the first one that's possible, and look for the cause afterward
```

- **Going back brings back the code, not the database.** So change tables in steps: add, save to both, copy, read the new one, save only the new one, remove.
- **Search by halves** with `git bisect`. For 1,000 changes, it takes 10 tests.
- **Then write a test** that fails on exactly this problem.

## Code from an AI

- Tidy doesn't mean correct.
- Write down the cases **before** you read the code.
- Look up packages that you don't know.
- Look at what was deleted, weakened, or never asked for.
- If you can't explain it, it isn't ready.

## Your own safety net

**Harm = how many get through × how many people × how long.**

Start with a way back, then a restored backup, then tests for what would hurt the most. Add checks that **don't share a blind spot** with the ones you have.
