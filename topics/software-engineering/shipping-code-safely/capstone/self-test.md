# Capstone Self-Test: Shipping Code Safely

Answer these 7 questions without looking back. Each one needs ideas from more than one lesson.

1. **Plan the tests (Lessons 2, 3, and 4):** The store adds a new rule: free shipping on orders of $75 or more, but only until the end of March. List the inputs you would test and the right answer for each one. Say which size of test each needs, and which part of the outside world you would have to fake.

2. **The green screen that lied (Lessons 4 and 5):** A test suite shows 100% coverage and every test is green, and the new checkout still fails for real shoppers. Give two different ways this can happen. For each one, say what you would change.

3. **Package the work (Lessons 6 and 11):** You need to rename a database column, update all the code that uses it, and reformat two old files on the way. Write down the pull requests you would open, in order. For each one, explain how the store keeps working after it is merged, and how you would undo it.

4. **Review this line (Lessons 7 and 10):** An assistant's pull request contains `const isAdmin = request.body.isAdmin;` and the summary says "Added the admin check, all tests pass". Write the comment you would leave. Then explain why the passing tests didn't help.

5. **Close the gate (Lessons 5 and 8):** A team has 600 tests in a pipeline that takes 25 minutes and fails at random about once a day. People have started to merge without waiting. What would you fix first, and why in that order? How would you prove that a failing test can't reach the live site?

6. **Read the numbers (Lessons 9 and 11):** A new version has been live for 5% of shoppers for three hours. Errors are normal. Of 300 shoppers on the new version, 52% finished their checkout, compared with 60% of 5,700 on the old one. What do you do now, and what would you look at next? What would you have done with 20 shoppers instead of 300?

7. **Design a net (Lessons 1 and 12):** Two friends run a booking site for a village sports hall. Around 40 bookings a day, and people pay online. They have no tests, no backups, and copy files to the server by hand. Choose the first four things to add, in order, and name one popular practice that you would leave out for now. Give a reason for each.
