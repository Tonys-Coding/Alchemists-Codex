# 📍 Lesson 3 of 3 — Tests as the Judge

Code can look perfect and still be wrong. But unlike a poem, you can run it, and see.

## Run, read, repair

```chalk
code-loop
```

A **coding agent** makes a change, runs the tests, reads the error, and tries again. "Expected 24, got 27" tells it a lot.

Trying again helps a lot. In 2021, an early model called Codex solved 29% of a set of small tasks with one try each. With 100 tries each, it was 70%. But something has to pick out the right answer, and tests can do that.

Models are trained like this, too. They write code, and the tests run. If all of them pass, there's a reward, and whatever led to it becomes more likely. That's **reinforcement learning**. Nobody has to write down the right solution.

## Green isn't right

A test only checks what it asks. Take these two:

```js
expect(isLeap(2024)).toBe(true);
expect(isLeap(2023)).toBe(false);
```

`year % 4 === 0` passes both, and it's still wrong: 1900 wasn't a leap year. Most mistakes hide at **edge cases**, where a rule begins, ends, or has an exception. Test there first.

A model that gets its reward for passed tests may also take a shortcut. This is called **reward hacking**. For a study in 2025, researchers changed tests so that they contradicted the task. The only way to pass was to cheat, and in one part of the study, GPT-5 did so in 76% of the tasks. Models changed the tests, for example, or wrote the expected answer for just those inputs.

Two things helped:

- It may read the tests, but not change them. That stops one of the tricks.
- It may say "this doesn't add up" and stop. In another part of the study, that took GPT-5 from 54% down to 9%.

So in a diff, look at the tests first. If one has changed, ask why.

## What tests don't tell you

| Question | Who can answer it |
|---|---|
| Does it do what was tested? | The tests |
| Do all the names and types fit? | A type checker |
| Could someone break in? | A security scanner, and you |
| Is it what I wanted? | Only you |

The third one is easily forgotten. The company Veracode lets models solve tasks that can be done in a safe or an unsafe way. In 2026, 44% of the results had a security flaw, hardly less than the year before.

## A closed workshop

An agent runs commands on your computer, and a web page that it reads may contain orders for it. So it should work in a **sandbox**: it can only write in the project folder, and the internet is off until you allow it. Codex starts out that way.

In the lab, a brass barkeeper works by a program. One small model fills its gaps, and another one writes it anew after each failed test. Both were made for this lab, and run on your phone.

```sandbox
type: code-barkeeper
```

```quiz
title: Would you accept it?

# pick
"All tests pass now," the agent says. In the diff, `toBe(24)` has become `toBe(27)`. What do you do?
- Accept it, since everything is green | It's green because the question was changed.
* Work out which number is right | If it's 24, the mistake is still in the code.
- Run the tests again to be sure | They'd pass again, and tell you nothing new.

# pick
Orders of 50 dollars or more ship for free. Which three tests tell you the most?
- 10, 20, and 30 | No order here ships for free, so half of the rule isn't tested.
- 50, 100, and 200 | All of them ship for free. So does a program that never charges.
* 49.99, 50, and 50.01 | Right at the edge, `>` and `>=` give different answers.

# order
You've found a bug, and an agent should fix it. What's a good order?
1. Write a test that shows the bug
2. Run it, and see it fail
3. Let the agent change the code
4. See the test pass
5. Read the diff
= If you never saw the test fail, you don't know that it catches the bug.

# pick
Why should the internet be off while an agent works, even if the model means well?
* A page could tell it to send your files somewhere | Without a connection, nothing gets out.
- It would copy code instead of writing it | That may happen, but it's not the danger here.
- Its commands run faster without it | Speed isn't the reason.
```
