# Working on this repository

This repository is public, and its `main` branch is a live website. Two rules come before
anything else.

## Publishing rule

Passing automated tests does not constitute approval of business strategy or public-facing
content.

Every revision stays in preview until it is explicitly approved for publication by the owner.

- Work on a branch, open a draft pull request, and show the page as a private preview.
- Do not merge, and do not push to `main`, until the owner says in so many words to publish
  that revision.
- An approval covers the revision it was given for. It does not carry over to the next one.

## What does not belong here

Internal documents are kept privately, not in this repository: designs and specifications,
build plans, business strategy, notes on undecided questions, and any unapproved price,
percentage or financial model.

- Do not write specifications or plans under `docs/` and commit them. `/docs/` is ignored for
  that reason. Ask the owner where the private documents are kept.
- Do not put unapproved figures in code, comments, tests, commit messages or pull request
  descriptions.
- Do not invent contact details, a service area or an enrollment address. `CONTACT` in
  `src/data.py` holds only values the owner has approved, and `SITE_URL` stays empty until the
  owner approves where the site is published.

## Building and checking

See `README.md`.
