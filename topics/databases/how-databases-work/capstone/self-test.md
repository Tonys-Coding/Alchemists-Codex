# Capstone Self-Test: How Databases Work

Answer these 7 questions without looking back. Each one needs ideas from more than one lesson.

1. **From file to tables (Lessons 1 and 3):** A friend's store keeps everything in one spreadsheet, with one row per item sold. Name two things that can go wrong with the *way it is saved* and two that can go wrong with the *way it is laid out*. Then sketch the tables you would use instead.

2. **One question, two families (Lessons 2 and 4):** The store needs "total spent per customer this month" and "everything about order 1001". Which family makes each one easy? If you could have only one database, which would you choose, and why?

3. **Follow a slow page (Lessons 5, 6, and 8):** An order history page takes four seconds. The plan shows a sequential scan that reads 8,334 pages to return 24 rows. Explain what those numbers mean, which index you would add, and how you would check that it worked.

4. **When an index doesn't help (Lessons 5, 6, and 8):** Someone adds an index to the `status` column, but the report on shipped orders is no faster. Shipped orders are 99% of the table. Is the database wrong? What would make that report faster?

5. **The power goes out (Lessons 7 and 9):** A customer sees "order confirmed" and the server loses power one second later. Explain how the order survives. Then explain why both a B-tree database and an LSM database keep a log, even though they store data so differently.

6. **The last lamp (Lessons 9, 10, and 11):** One lamp is left and two people press Buy. Show how both can succeed even though each checkout is a transaction. Give two different fixes, and say what the unlucky shopper's request receives in each case.

7. **Grow the store (Lessons 12 and 13):** Orders have reached the point where reports slow down the checkout, and a teammate wants to "shard everything by date and move to a NoSQL database". What would you do first? What is wrong with the date as a shard key? What evidence would convince you that a second database is worth it?
