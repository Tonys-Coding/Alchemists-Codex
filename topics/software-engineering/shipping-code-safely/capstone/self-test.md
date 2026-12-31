# Self-Test

Ten questions, and each one needs more than a single lesson. You get one try at each, and an explanation right after.

```quiz
title: Ten questions across twelve lessons

# pick
Free shipping starts at $75, and only until March 31. What's the best set of unit tests?
- $50 and $100, on March 15 | Neither limit is ever touched. `>` instead of `>=` would go unnoticed.
* $74.99 and $75.00, each on March 31 and on April 1 | Both sides of both limits, with a clock that the test sets.
- Every whole amount from $1 to $200, on today's date | That's 200 tests, and none for the end date.
- $75.00, checked in the browser on March 31 | That's one side of each limit, and you'd have to wait for the day.

# pick
Coverage is 100%, everything is green, and real payments of $0.30 fail. Where's the gap?
- In the coverage, which should have been measured by branch | Every branch may have run. The rule isn't in your code at all.
- In the number of tests | A hundred more against the same fake would be green as well.
* In the payment stand-in, which accepts amounts that the real service refuses | A contract test against both would show the difference.

# order
You want to replace the column `total`, and tidy up two files on the way. In which order do you merge?
1. Tidy up the two files, without changing what they do
2. Add the new column
3. Save to both columns
4. Copy the older rows
5. Read from the new column
= Tidying up goes by itself, so that nobody has to look for the real change in it. After each step the app works, and you can still go back.

# line
An assistant wrote this. The summary says: "Added the admin check. All tests pass." Which line is the problem?
| const { orderId, isAdmin } = request.body;
| const user = await signedIn(request);
> if (!isAdmin) throw new Error('No');
| await deleteOrder(orderId, user);
= The request says who's an admin, so anyone can claim it. The server has to look it up for the person who's signed in. The tests passed because they sent `isAdmin: true`, too.

# guess
A team has 200 browser tests, and each fails by chance in 1 of 200 runs. How many of 100 runs are red for no reason?
scale: 0 to 100
unit: runs
answer: 63
within: 14
= 1 − 0.995²⁰⁰ is about 0.63. No wonder that people press "Run again" without looking.

# pick
The tests run side by side with the build. The release has `needs: [build]`. Yesterday, a release went out with a red test. What's the repair?
- Put the tests before the build in the file | The order in the file doesn't matter. Only `needs` does.
* Add the tests to `needs` | Then the release waits for them, and doesn't start if they fail.
- Ask everyone to look before merging | That works until someone's in a hurry.
- Make the tests faster than the build | They'd finish first, and their result would still be ignored.

# pick
After an hour at 5%, 100 people have seen the new version. 54 of them finished, and it's 60% on the old one. No errors. What now?
- Roll back, since six points are a lot | With 100 people, luck explains up to about 10.
- Go on to 100%, since it's within the range of luck | It could just as well be six points worse. You don't know yet.
* Stay at 5%, or go a little higher, and look again with more people | With 500 it's down to 4 points, and then six would mean something.

# pick
Errors rise right after a release. It has a flag, and it also removed a column that the previous version reads. What do you do?
- Roll back to the previous version | It would ask for a column that's gone, and nothing would work.
* Turn off the flag | The new code stays, and only the new part is off.
- Restore last night's backup | You'd lose all orders since then, and it takes hours.
- Search the 14 changes for the cause | Later. People are still running into it.

# guess
64 changes since the last good version. How many tests does `git bisect` need to find the bad one?
scale: 1 to 64
unit: tests
answer: 6
within: 1
= 64, 32, 16, 8, 4, 2, 1: six halvings. That's also why small commits pay off. What you find is a change you can read.

# pick
Two friends run a booking page for a sports hall, with 40 bookings a day and online payment. They have no tests and no backups, and copy the files by hand. What can wait?
- A backup that they've restored once | Lost bookings and payments can't be brought back in any other way.
- A tested way to return to the previous version | That helps with every kind of mistake, from the first day.
* Releasing to 1% of visitors first | With 40 bookings a day, 1% is one person every few days. It would take months to learn anything.
- Tests for the price and for double bookings | Those are the mistakes that cost money and trust.
```
