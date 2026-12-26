# Curriculum Cheat Sheet: Shipping Code Safely

A 5-minute recap of all 12 lessons, handy before you open a pull request, press release, or try to work out what just broke.

1. **What can go wrong:** A small change can break something far away. The later you find a bug, the more it costs. Small releases leave few suspects and are easy to undo.
2. **A useful test:** Set up, run, check. Test the edges, awkward numbers, and wrong input. Work out the expected answer from the rule, and see the test fail once before you trust it.
3. **Three sizes of test:** Unit tests check rules in milliseconds. Integration tests check that real pieces work together. Browser tests check the journeys that matter most. Use the smallest test that can catch the bug.
4. **Fakes:** Stand-ins for payments, email, and the clock. Pass them in from outside. A fake that is kinder than the real thing hides bugs, so copy the rules that matter and check against the real service regularly.
5. **Trustworthy tests:** Wait *until* something happens, never for a fixed time. Give each test its own data. Before you call a test flaky, make sure it isn't right. Coverage shows what ran, not what was checked.
6. **Pull requests:** One kind of thing, under about 400 lines, and the store works after every merge. Say what, why, how you checked it, and where to look. No conflict doesn't mean no bug.
7. **Reviews:** First ask whether it is the right change, then whether it can hurt someone. Never trust values from the browser. Label each comment, be strict about harm, and be relaxed about taste.
8. **Automatic checks:** Every change, every time. Quick checks first, side by side, with a cache. The release must *wait* for the checks, or a red cross stops nothing.
9. **Safe releases:** A few people first, then more. Watch errors, speed, and whether people still finish what they came to do. With few people, wait before you judge. Remove a switch once everyone has the feature.
10. **AI-written code:** It looks tidy even when it is wrong. Compare it with your request, write the test cases yourself, look up unknown packages, and check which files changed. If you can't explain it, it isn't ready.
11. **When it breaks:** Stop the harm, then find the cause. Switch off, roll back, fix forward, or restore, in that order. A rollback doesn't bring back the old database, so add first and remove much later.
12. **Your own safety net:** Start from the risks, not the tools. Several imperfect checks with different blind spots beat one thorough one. Everyone needs automatic tests, a way back, and backups that have been restored.

## Before you open a pull request
1. **Read your own change** from top to bottom. (Lesson 6)
2. **Break the code on purpose** and see a test fail. (Lesson 2)
3. **Split it** if it does two kinds of thing. (Lesson 6)
4. **Say where you are least sure.** (Lesson 6)

## Before you release
1. **Is every check green**, and would a red one really stop it? (Lesson 8)
2. **How do we undo this?** Would the old code still work with the new database? (Lesson 11)
3. **How will we know if it goes wrong?** (Lessons 9 and 11)
4. **Will someone be around** for the next few hours? (Lesson 9)

## When something breaks
1. **Tell people** in one short message. (Lesson 11)
2. **Switch it off or roll back.** (Lesson 11)
3. **Then look for the change that did it.** `git bisect` can search for you. (Lesson 11)
4. **Add a test** that would have caught it. (Lesson 12)

## What's Next
- **Finding and fixing bugs:** reading error messages, using a debugger, and narrowing down a cause.
- **Watching a live system:** logs, measurements, and following one request through several services.
- **How Databases Work:** if you haven't taken it, it explains the last-lamp race and why changing a table needs care.
