# Impact Business Research website

The Impact Business Research site: the knowledge side of Impact. Every lesson, guide and course,
organized in four layers (Foundations, Functions, Systems, Certification), plus the checks a network
member passes before delivering a service themselves. It is one self-contained page, `index.html`.

This repository is public and its `main` branch is the live site. Read "Publishing rule" below
before changing anything.

It is the sister site of [Impact Business Solutions](https://github.com/lasting-oasis/impact-business-solutions)
and [Impact Business Network](https://github.com/lasting-oasis/ImpactBusinessNetwork), and is built the
same way.

## Layout

- `index.html`: the built page, ready to host as is.
- `src/`: what the page is built from.
  - `data.py`: every word on the page, the four stages of the hero and the contact details. Edit this to change content.
  - `shell.html`: page layout and styles.
  - `hero.js`: the hero scene (see below).
  - `build.py`: builds the page.
- `tests/`: the checks (see below).
- `CLAUDE.md`: the same two rules as below, for AI coding sessions.

## Publishing rule

Passing automated tests does not constitute approval of business strategy or public-facing
content.

Every revision stays in preview until it is explicitly approved for publication by the owner:

- Work on a branch, open a draft pull request, and show the page as a private preview.
- Do not merge, and do not push to `main`, until the owner says in so many words to publish
  that revision.
- An approval covers the revision it was given for. It does not carry over to the next one.

## What does not belong in this repository

Internal documents are kept privately: designs and specifications, build plans, business
strategy, notes on undecided questions, and any unapproved price, percentage or financial
model. `/docs/` is ignored so that a working copy written there is not committed by accident.

## Rebuild after editing

```
python3 -I src/build.py .
```

That rewrites `index.html` here. Python 3.9 or newer, no packages needed.

## Check your changes

```
python3 -I -m unittest discover -s tests
```

These need nothing installed. They fail if a section or an in-page link goes missing, if a price or
percentage appears, if a contact detail other than the approved one appears, if the hero loses its
"Illustration, not real data" label, or if this repository points at the internal documents. One of
them fails when `index.html` is older than its sources, which means: rebuild.

```
node tests/check_page.js
```

This one opens the page in Chromium and tries it the way a visitor would: widths from 320 to 1920
pixels, every stage of the hero, "Run again", reduced motion, a browser where three.js cannot load,
and one with scripts turned off. It needs Node and [Playwright](https://playwright.dev/). Options:

- `--three path/to/three.min.js`: use a local copy of three.js r128, so nothing leaves the machine.
- `--font path/to/BricolageGrotesque.woff2`: embed the font, so text is measured in the real typeface.
- `--shots <folder>`: save full-page screenshots.

Passing these checks is not approval to publish. See "Publishing rule".

## The hero scene

A small neural network reads a business's records and fires its answer into the family's dot field.
Five inputs (Operations, Marketing, Accounting, Finance, Plans) send yellow signals through two hidden
layers into one output node. The output charges, then either fires, sending a signal down into the dot
field and setting off waves, or fizzles when there is too little to go on. Its answer is written out in
the box under it.

There are four stages, Informal, Formal, Measured and Automated, set out in `STAGES` in `src/data.py`:
which inputs are on record and how strong they are, how the weights are shaped, how fast the signals
travel, how many waves the output sends and what it answers. The scene runs through them in turn until
a visitor picks one or presses "Run again".

The network is drawn in SVG. The dot field under it is the Solutions three.js field (r128, loaded from
the same address): discs that face the camera on a plane seen in perspective, lifted yellow on the
crests and sunk blue in the troughs. If three.js cannot load or the browser has no WebGL, a flat dot
pattern stands in and the network still runs. Without scripts the page shows a still drawing of the
network. Under reduced motion each stage is shown already finished, and nothing moves.

## Preview with no connection

The published page links its font from Google Fonts and loads three.js from cdnjs. For a page that
renders with no connection, point the build at local copies of either or both:

```
python3 -I src/build.py preview --local-font path/to/BricolageGrotesque.woff2 --local-three path/to/three.min.js
```

The font is embedded in the page. three.js is linked by its path on this machine, so that page only
works here.

## Values that are not invented

`CONTACT` in `src/data.py` holds only contact details the owner has approved. While it is empty the
footer says that official contact details are not yet approved. `SITE_URL` stays empty until the owner
approves where the site is published, and GitHub Pages stays off until then.
