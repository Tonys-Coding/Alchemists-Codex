# Shipping Checklists

Use this page when you are about to test, review, release, or repair something, or when you need the name for the same idea in another tool.

## Which test should I write?

| You want to know whether... | Write | Not |
|---|---|---|
| **A rule gives the right answer** | A unit test, with the edges | A browser test for each case |
| **Two pieces agree with each other** | An integration test with the real pieces | A unit test with both sides faked |
| **A customer can finish the main journey** | One browser test | A hundred of them |
| **Your fake still behaves like the real thing** | A contract test, run against both | A comment that says "keep in sync" |
| **A bug you just fixed stays fixed** | The smallest test that fails without the fix | Nothing, because "it's fixed now" |

## Inputs worth trying

| Kind | Examples |
|---|---|
| **Edges** | Exactly the limit, one below it, one above it |
| **Nothing** | Empty text, an empty list, zero, a missing value |
| **Messy text** | Extra spaces, capital letters, accents, emoji, very long names |
| **Numbers** | Negative, very large, amounts that don't divide evenly |
| **Time** | The last minute of a period, February 29, another time zone, the night the clocks change |
| **Twice** | Two clicks, two tabs, the same request sent again |

## Reviewing a change

1. Does it do what the description says, all of it, and nothing else?
2. Does it touch money, passwords, personal data, or deleting?
3. Where does each value come from? If it's the browser, is it checked?
4. What happens when something is empty, missing, slow, or refused?
5. For each test: what mistake would make this one fail?
6. Could we undo this tomorrow?

## Extra questions for AI-written code

1. Does every sentence of the request match the result?
2. Did it change files or tests that you didn't ask it to touch?
3. Is every package, function, and setting real?
4. Did it remove an error, or only hide it?
5. Could you explain this code to a teammate?

## What to do when a release goes wrong

| What you see | Do first | Watch out for |
|---|---|---|
| **The new part is behind a switch** | Turn it off | Check that it is off everywhere |
| **Errors started right after a release** | Roll back | Did the release change the database? |
| **The database changed too** | Fix forward, unless the old code still works with it | A rollback could make it worse |
| **Data was deleted or damaged** | Stop everything that writes. Then restore | Copy the damaged database before you touch it |
| **No release, but errors** | Look for what else changed: settings, traffic, another company's service | Don't roll back code that isn't the cause |

## The same idea, different names

| Idea | You may also hear |
|---|---|
| **Set up, run, check** | Arrange, act, assert. Given, when, then |
| **Fake** | Mock, stub, test double |
| **Browser test** | End-to-end test, E2E, UI test |
| **Pull request** | Merge request (GitLab), change list (Google) |
| **Pipeline** | Workflow (GitHub), build |
| **Test site** | Staging, pre-production |
| **Gradual release** | Canary release, staged or phased rollout |
| **Feature flag** | Feature toggle, switch |
| **Expand and contract** | Parallel change |
| **Postmortem** | Incident review, retrospective |

## Tools by job

| Job | Common choices |
|---|---|
| **Unit and integration tests** | Node.js test runner, Vitest, Jest (JavaScript). pytest (Python). JUnit (Java) |
| **Browser tests** | Playwright, Cypress, Selenium |
| **Checks on every change** | GitHub Actions, GitLab CI, Jenkins, CircleCI, Buildkite |
| **Finding likely mistakes** | ESLint (JavaScript), Ruff (Python) |
| **Formatting** | Prettier (JavaScript), Ruff or Black (Python) |
| **Feature flags** | LaunchDarkly, Unleash, or a small table of your own |
| **Errors and alerts** | Sentry, Grafana, Datadog |
| **Testing your tests** | Stryker (JavaScript), mutmut (Python) |
