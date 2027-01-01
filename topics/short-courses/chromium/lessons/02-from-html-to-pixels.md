# 📍 Lesson 2 of 3 — From HTML to Pixels

A page arrives as text, and a screen needs colored dots. Chromium gets from one to the other in five steps. Whether you write plain HTML, React, or Tailwind, they all end up here.

```chalk
chromium-steps
```

## What each step makes

| Step | Turns this | Into this |
|---|---|---|
| **Parse** | HTML | The **DOM**, a tree of elements |
| **Style** | The tree and your CSS | A final value for every property |
| **Layout** | Those values | A place and a size for every box |
| **Paint** | The boxes | Drawings, on one or more sheets |
| **Composite** | The sheets | One picture |

An element with `display: none` is in the tree, but layout gives it no box. So `querySelector` finds it, and no one sees it.

A sheet is called a **layer**. Most of a page shares one. An element that moves on its own, like a menu that slides in, can get a layer to itself. Then the graphics chip only has to move a finished sheet.

## Sixteen milliseconds

At 60 pictures a second, there are 16.7 milliseconds for each. If a change needs more, the screen shows the old picture once more. That's a **dropped frame**, and you see it as a stutter.

How much work a change makes depends on the step where it enters. Everything after that step has to be done again:

| You animate | Repeats |
|---|---|
| `left`, `top`, `width` | Layout, paint, composite |
| `color`, `box-shadow` | Paint, composite |
| `transform`, `opacity` | Composite |

```css
left: 80px;
transform: translateX(80px);
```

Both lines move an element to the right. The first makes the browser work out the boxes again, and on a long page that takes a while. That's why Tailwind's `animate-spin` turns an icon with `transform`, and why libraries such as TanStack Virtual keep only the visible rows of a long list in the tree.

## Who does the work

JavaScript, style, layout, and paint take turns on one **main thread**. While your code is busy with a big JSON file, none of the others gets a turn, and a tap on a button has to wait. Google measures this wait as **INP**, and PageSpeed Insights calls it good up to 200 milliseconds. If you do the work in pieces, a tap only waits for the piece in progress. React pauses its rendering this way for updates marked with `startTransition`.

Compositing has a thread of its own. So a CSS animation of `transform` keeps running while JavaScript is busy, and one of `left` stops.

Take a page apart and see for yourself:

```sandbox
type: chromium-page
```

You can do the same with a page of your own. Edge's developer tools have a 3D View that turns its layers, and the Performance panel in Chrome shows how long each step took.

```quiz
title: What gets repeated?

# pick
`querySelector('.promo')` finds an element that you can't see. Its `getBoundingClientRect()` is 0 wide and 0 high. Why?
- It was painted under another element | Then it would still have its size.
* It has `display: none` | It's in the tree, and layout gave it no box.
- It has `opacity: 0` | That only makes it see-through. Its box stays.

# pick
A panel slides in by changing `width`, and it stutters on long pages only. What helps most?
- `will-change: width` | `width` still changes the boxes, so layout runs for every picture.
- A faster JavaScript engine | The time goes into layout, and that isn't JavaScript.
* Sliding it in with `transform` | Nothing but compositing is repeated, however long the page is.

# order
A button turns from gray to green. What happens, in which order?
1. Style finds the new color
2. Paint draws the button again
3. Composite puts the picture together
= No box changes its place or size, so layout is left out.

# pick
An AI chat shows a spinner made with `transform` while JavaScript works through a long answer. What do you notice?
- Spinner and buttons both stop | The spinner doesn't need the main thread.
- Both carry on as before | A tap needs JavaScript, and that's busy.
* The spinner turns, and the buttons don't react | Compositing has its own thread. Your click handler doesn't.
```
