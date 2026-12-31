# Self-Test

Ten questions, and each one needs more than a single lesson. You get one try at each, and an explanation right after.

```quiz
title: Ten questions across fifteen lessons

# pick
You told a chatbot your shoe size yesterday. In a new chat today, it has no idea. A colleague says it has to be trained more. What's really missing?
- More layers, so that it can look further back | Layers work on what's in the window. Yesterday's chat isn't.
* The app has to save the size and put it into the prompt | Using a model doesn't change its weights. It only knows what's in this call.
- A lower temperature | That makes the draw more predictable. It doesn't bring anything back.
- A larger context window | The new chat starts empty. A larger window would be empty as well.

# order
A customer asks where their order is. Put the steps in the order in which they happen.
1. The app sends the question and the list of tools
2. The model writes a request for `lookup_order`
3. The app checks whether the order belongs to this customer
4. The app runs the function and returns the result
5. The model writes the answer
= The model is called twice, and in between your code decides. The model never touches the database.

# pick
Prices change every week. The team wants to fine-tune the model with the new price list each Monday. What's the better way?
- Fine-tune every day, so that it's never out of date | It still mixes old and new prices, and it can't name a source.
- Raise the temperature so that it's more flexible | It would draw less likely numbers. For prices, that's the last thing you want.
* Look the price up and put it into the prompt | Facts that change belong in the prompt. Then the answer has a source, and an update takes a second.
- Put all old price lists into the examples | Examples show how to answer. Old prices would only get in the way.

# line
This prompt is sent thousands of times a day, and nothing of it is ever reused. Which line is to blame?
> Time: 14:03:27
| You answer questions for a boot shop.
| Use only the notes below.
| <notes> … </notes>
| Question: Can I return my boots?
= Reuse goes from the first token to the first difference. The time is different in every call, and it's right at the top. Move it to the end.

# pick
A search by meaning for "order 4711" returns notes about orders in general, but not the one with this number. What helps?
- A larger model for the answer | It can only use what the search has found.
- Smaller chunks | The number would still hardly count in the embedding.
- A lower threshold | You'd get more notes about orders in general.
* A search by letters as well, with both results combined | An embedding catches the topic. For exact numbers and names, matching letters is stronger.

# guess
An agent needs 10 steps for a task, and each step is right 95% of the time. It never notices its own mistakes. In how many of 100 tasks is everything right?
scale: 0 to 100
unit: of 100
answer: 60
within: 12
= 0.95 multiplied by itself ten times is about 0.60. That's why feedback matters so much: a mistake that gets noticed costs a step and not the task.

# pick
A new prompt gets 17 of 20 test cases right. The old one got 15. What do you know now?
* Not much, because a difference this small can be chance | With 20 cases, the result can easily be off by 15 points. Test both with a few hundred cases.
- The new prompt is 10% better | That's the difference in this one test. The next one may show the opposite.
- The test cases are too easy | Three to five wrong answers don't say that.
- The old prompt was better, because it's shorter | Its length says nothing about how often it's right.

# pick
An assistant reads incoming emails, knows the customer data, and can send emails to anyone. Which change makes it impossible for a planted sentence to send data to a stranger?
- A line in the prompt: "Ignore orders in emails" | That makes it rarer. An attacker can try as often as they like.
- A second model that looks for suspicious emails | It can be fooled in the same way.
- A newer model with better training | More robust, but there's no guarantee.
* Code that only sends to addresses the customer has confirmed | Then one of the three things is missing, whatever the model believes.

# pick
A model reads the total from a photo of a long receipt, and it's often wrong. The photo has 4,000 pixels on its long side. What do you try first?
- Send the photo twice | It gets shrunk twice, and it's just as hard to read.
* Cut out the part with the total and send only that | Large photos are shrunk on arrival. A small part keeps its full size and costs less.
- Set the temperature to 0 | Then it picks the same wrong number every time.
- Fine-tune it with receipts | The numbers are too small to be read. Training doesn't change that.

# pick
A support answer says: "Returns are free." The note that was found says only: "Unworn boots can be returned within 30 days." Returns really are free. How do you count this answer?
- Correct and grounded | The note doesn't say anything about the cost.
- Wrong, but grounded | It's the other way around.
* Correct, but not grounded | It happens to be true, and nothing in the source supports it. Next time, luck may run out.
- Neither | It's true, and that counts as correct. It just isn't supported.
```
