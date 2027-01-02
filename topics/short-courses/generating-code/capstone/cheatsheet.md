# Cheat Sheet

## Three kinds of help

| | It sees | You get |
|---|---|---|
| Completion | Code before and after the cursor, open files | The missing piece |
| Next edit | The same, and your last changes | A change, and its place |
| Agent | Whatever it searches for and reads | A diff |

## Help it see

- Clear names, and the imports first
- The rule in a comment, with its numbers
- A similar file, open beside it
- In AGENTS.md: how to run the tests, and what's off limits

## When an edit fails

| The old text is there | Then |
|---|---|
| Never | Read the file again. It has changed |
| Several times | Include more of the lines around it |

## Tests that tell you something

Ask just before the edge, right at it, and where it happens for the second time.

```js
expect(shipping(49.99)).toBe(5);
expect(shipping(50)).toBe(0);
```

If a test has never failed, you don't know what it catches.

## Before you accept

1. Did a test change? Ask why.
2. Is there a new package? Look it up.
3. Is there anything you didn't ask for?
4. Does something from outside end up in a query, a page, or a command? Check how it's made safe.
5. Could you explain every line?

## Before you let it run

- It can only write in the project folder.
- The internet is off until you allow it.
- Your work is in Git, so you can go back.
