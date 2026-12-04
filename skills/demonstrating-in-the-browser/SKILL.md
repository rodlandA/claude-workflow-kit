---
name: demonstrating-in-the-browser
description: Use when the user wants to watch a change being tested in the running web app in their own Chrome instead of getting a checklist — "vis meg i nettleseren", "kjør stegene", "test it while I watch", "show me it working", "demo it for me", or validating a PR in the app while they look on. Also when a feature is to be shown off live to someone — "vis frem featuren", "demo for kollegaen", "show the team what it does". Applies to Claude in Chrome (mcp__claude-in-chrome__*) sessions.
---

# Demonstrating in the browser

The user watches the Chrome tab, not the terminal. Everything they need to follow — which step, what
you are about to do, where, and what happened — is shown on the page, at a pace a person can
read. The terminal gets one line before you start and the report at the end.

## Setup

1. Write the step list first: one title per outcome the user checks. It fixes the total shown
   as "Step n/total". Creating test data is a step too. Grep the code on the path for
   `confirm(`, `alert(` and `prompt(` now, not mid-run (§ Rules).
2. `open -a "Google Chrome"` in Bash, so the window is in front.
3. `tabs_context_mcp`, then `tabs_create_mcp`. Work only in the new tab, never in one of theirs.
4. Navigate to the app and wait 1 s: right after `navigate` the page can still ignore clicks
   and refuse scripts. Read `overlay.js` in this skill's folder and pass its whole text to
   `javascript_tool`; it returns `demo overlay ready`. Set the labels to the conversation's
   language, e.g. `Object.assign(__demo.words, { step: 'Steg', startingIn: 'Starter om', watch: 'Følg med i denne fanen.' })`.
5. **Make sure they can see the tab before step 1.** When `tabs_context_mcp` had to create a
   new group, the tab sits in a new Chrome window that may be behind theirs, and Chrome can
   refuse Apple events, so you cannot raise it. Give the tab a unique `document.title`, name it
   in the terminal, and call `__demo.ready(title, detail)`: a card with a Start button, the
   overlay's one clickable element. Then `await __demo.waitForStart(25000)` in a loop until it
   returns `true` — they clicked, so they are watching. A demo nobody saw is run again.
6. One terminal line: which tab to watch and the number of steps. After their Start click, go
   straight to step 1; without one, `__demo.countdown(10)` and a 10 s `wait`.

## The overlay

| Call | Shows |
|------|-------|
| `__demo.step(n, total, title, detail)` | Top-centre card: "Step n/total", progress bar, title, what to expect |
| `__demo.done(result, ok = true)` | ✓ and the observed result in green, or ✗ in red |
| `__demo.spotlight(target, label)` | Orange outline, label and dimmed surroundings; moves the big cursor there. Clears itself on the next click. `target` is a CSS selector, or `[x, y, frameWidth]`: the element at a screenshot point, with the width of the screenshot's coordinate frame |
| `__demo.transition(text, ms = 1800)` | Brief centred card between steps |
| `__demo.countdown(seconds)` | "Starting in N s" lead-in |
| `__demo.ready(title, detail)` / `await __demo.waitForStart(ms)` | Centred card with a Start button; resolves `true` on the click, `false` after `ms` |
| `__demo.clickAt(x, y, frameWidth)` | Cursor move and ripple at a screenshot point, for an action that has no real click (a key press, a JS-driven change) |
| `__demo.place('bottom' or 'top')` | Moves the card when it covers what you need to read |
| `__demo.remove()` | Removes everything and its listeners |

The big cursor and the click ripple follow real mouse events on their own: every `computer`
hover and click drives them. The card fades when the pointer is under it.

The overlay lives in a shadow root with `pointer-events: none` and `aria-hidden`; the Start button is its only clickable element, and only while the ready card shows. Clicks and
keys reach the app exactly as without it — an app button under the card still receives the
click, and `elementFromPoint` returns the app's element. It is not a reason to skip the overlay.

## Every step: announce, pause, point, act, observe, mark

One `browser_batch` per step. The pauses are `wait` items inside the batch — batching does not
make it fast, missing waits do.

```json
[
  {"name": "javascript_tool", "input": {"action": "javascript_exec", "tabId": T,
    "text": "__demo.step(3, 6, 'Rename the mission', 'Expect: the card shows the new name')"}},
  {"name": "computer", "input": {"action": "wait", "duration": 3.5, "tabId": T}},
  {"name": "javascript_tool", "input": {"action": "javascript_exec", "tabId": T,
    "text": "__demo.spotlight('[aria-label=\"Mission menu\"]', 'Opens the menu')"}},
  {"name": "computer", "input": {"action": "wait", "duration": 1.5, "tabId": T}},
  {"name": "computer", "input": {"action": "left_click", "ref": "ref_12", "tabId": T, "action_summary": "Opens the mission menu"}},
  {"name": "computer", "input": {"action": "wait", "duration": 1.5, "tabId": T}},
  {"name": "computer", "input": {"action": "zoom", "region": [0, 80, 600, 400], "tabId": T}}
]
```

Read the zoom, then `__demo.done('Card shows "Survey B"')` — or `done('…', false)` — wait 2 s,
`__demo.transition('Next: delete')`, wait 2 s, next step.

A step with several actions (menu, item, type, Enter) gives each click its own spotlight and
1.5 s; spotlight a field before typing into it. A result that is not what the step expected
goes through § When a step fails before it is marked.

| Moment | Pause |
|--------|-------|
| Countdown before step 1 | 10 s |
| After `step()`, before acting | 3–4 s |
| Spotlight shown, before the click | 1.5 s |
| After the action, before reading | 1–2 s |
| After `done()` | 2 s |

A step costs about 15 s. Short of time: ask which steps to drop. Keep the pauses; they asked
to be able to follow.

**Coordinates.** Everything takes screenshot coordinates: `click`, `zoom`,
`spotlight([x, y, frameWidth])` and `clickAt`. The screenshot frame is scaled (a 2300 px wide
viewport came back as a 1494 px screenshot); `frameWidth` is the width the screenshot reports
as its coordinate frame, and the overlay converts with it. It changes when the window does —
take it from the latest screenshot.

**Short-lived UI** — a toast, a snackbar, a flash — can be gone before a screenshot returns: a
screenshot can land 5–10 s after the action. Before the action, start a `MutationObserver` that
pushes `[time, text]` into a window array whenever the expected text appears, and read that
array as the observation; the screenshot is only a bonus.

A target that appears only after a click — a menu item, a dialog field — needs a screenshot or
`find` first. End the batch there and continue the same step in a second batch.

## Rules

- **Re-inject after every navigation and reload.** A new document has no overlay. Check
  `typeof __demo`, inject again, set the words, repeat the current `step()` call.
- **Never trigger `alert`, `confirm`, `prompt`, a file picker or a "Save as" prompt.** A native
  dialog blocks the extension. If the app opens one on the path, leave that step out and tell
  the user.
- **Ask before anything that reaches past the app under test** — a command to a shared
  simulator or robot, a message, a write to a service others use. Stop the run and ask in the
  terminal; never start it as a step on your own.
- **Leave the user's data alone.** Create throwaway items with obvious names, and offer to remove them
  at the end.
- **GIF on request.** `gif_creator` `start_recording` before the countdown, `stop_recording`
  after the last `done()`. Exporting downloads a file: ask first, even
  when they asked for the GIF.
- **Finish.** `__demo.remove()`, report, then ask whether to keep the tab. Close it only if they
  do not want it kept.

## When a step fails

A ✗ is a finding the user has to decide on. Before marking it:

1. **Keep the evidence while the page still shows it**: a `save_to_disk` screenshot, the
   console errors (`read_console_messages` with `onlyErrors`), and the server log lines from
   the step's moment. Write down the input, what was expected and what was seen.
2. **Rule out the test.** Read the code path: was the expectation right? Repeat the step once
   with longer waits. Only a ✗ that repeats is a ✗; one that passes the second time is
   reported as flaky, with both observations.
3. **Mark it**: `done('Expected X, saw Y', false)`. Both halves, one line, red on the card.
4. **Older than the change?** Run the same step against the base branch, built and served the
   same way. A failure that is there too is pre-existing: no reason to hold this change, still
   a finding.
5. **Go on only with steps that do not depend on it**; otherwise stop the run.

Do not fix anything during the run. In the report, each failure goes at the bottom: expected,
seen, the evidence paths, the repeat and the base-branch result. Then ask, one failure at a
time through the question tool: fix it in this change, track it separately (the project's
issue skill if it has one), or accept it. The change is not ready, and is not merged, while a
✗ is undecided.

## Showcasing a feature

The same run, for an audience that wants to see what the feature gives them rather than
whether it works. Everything above holds — setup, the visible-tab check, pacing, the
overlay — with these differences:

- **Prove it first.** Run the path once yourself before the audience watches. A showcase has
  no ✗: if a step breaks during the real run, stop, say so, and fix it before showing again.
  § When a step fails is for testing, not for this.
- **Titles say what the user gains**, not what to expect: "Cancel a sketch without losing
  redo", not "Expect: redo still available". `done()` names the benefit just seen.
- **Data that reads well.** Missions, items and names that look like real use, created for the
  run and removed afterwards on request; never test names like `869 line first`.
- **Open with one card** on what the feature is and who it is for, close with one on how to
  reach it. Both via `transition()` with 4–5 s.
- **A recording, if it is going anywhere.** `gif_creator` as in § Rules for a quick clip; a
  polished, cut film is the `recording-demos` skill's job, not this one's.

## Files in and out

`file_upload` takes only files shared with the session; a path like `~/Downloads/x.json` is
rejected, and clicking the button that opens the picker blocks the run. Spotlight that button,
then read the file yourself and feed its content, as a `JSON.stringify`'d literal, to the input:

```js
const input = document.querySelector('input[type=file]');
const dt = new DataTransfer();
dt.items.add(new File([CONTENT_AS_JS_STRING], 'survey.geojson', { type: 'application/geo+json' }));
input.files = dt.files;
input.dispatchEvent(new Event('input', { bubbles: true }));
input.dispatchEvent(new Event('change', { bubbles: true }));
```

To verify what a Blob download contains, capture every Blob the page turns into a URL, before
the export step. The real download still happens; read the export with
`await __blobs.at(-1).text()`:

```js
window.__blobs = [];
const realCreate = URL.createObjectURL;
URL.createObjectURL = function (obj) {
  if (obj instanceof Blob) {
    window.__blobs.push(obj);
  }
  return realCreate.call(this, obj);
};
```

## Report

In the terminal, one line per step — number, title, ✓ or ✗, what was observed — then anything
left behind (test data, the tab, a GIF) and what they need to decide — every ✗ among it, as
§ When a step fails says. The bottom line goes last.

## Common mistakes

| Mistake | Instead |
|---------|---------|
| Narrating each action in the terminal | The card; the user is looking at Chrome |
| About a second between actions | 3–4 s after announcing, 1.5 s on the spotlight |
| Skipping the overlay because it "changes what the user judges" | It cannot receive input |
| Avoiding `browser_batch` to slow down | `wait` items inside the batch |
| Clicking "Choose file" | `DataTransfer` into the input |
| Overlay gone after a reload | Re-inject and repeat the current `step()` |
| Marking ✗ on first sight, or fixing it on the spot | Evidence, one repeat, the base branch; then the user decides |
