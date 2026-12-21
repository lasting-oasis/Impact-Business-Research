# Impact Business Research
The public presentation is a Python-built static site. It uses the division paths and build entry convention of the full platform. This edition offers the home page with its four-stage interactive figure and the early edition of the learning material in every division, carried as renderer outputs under `src/publications/`. The learning pages are marked as an early edition under review. A machine-translated Spanish copy, not yet reviewed by a person, is carried under `es/`. All assets are local.

## Build and verify
From a clean checkout using Python 3.9 or newer, choose a new directory outside the repository.

```sh
python3 -IB src/build.py ../site-output
python3 -IB tools/verify.py ../site-output
```

The verifier prints the reviewed artifact fingerprint. It checks the source inventory, file digests, local assets, internal links and fragments. The release workflow deploys only the built directory.

## Editing
Edit the page content in `src/data.py`, the presentation in `src/pages.py` and `src/shell.html`, and the styles in `src/assets/site.css`. The home page uses `src/home.html`, `src/casebook.html` and the local portal and cases assets. The search snapshot in `src/assets/catalog.js` has one row per public destination. Refresh the rows and check the links when the catalog changes. Service prices stay on Solutions.

The versioned learning files are inputs. After validating their hashes, the builder applies `src/editorial.py` to the HTML for this edition. This updates shared descriptions and headings, connects the examples and corrects the guide count and margin check. Edits that target specific pages fail the build when their source no longer matches. Review those edits when importing another edition. The verified artifact lock records the final bytes. All non-HTML learning files are copied unchanged. Bricolage Grotesque is served locally under the SIL Open Font License in `src/assets/OFL.txt`.

`release.json` selects exact files. An edition with reviewed learning material can carry the selected renderer outputs at their original paths under `src/publications/`; record each file's SHA-256 in `transfers`. A transferred division index can replace its introductory page. Include all referenced assets and preserve the learning engine files byte for byte. Media entries use the renderer in `src/media.py`. Only listed files enter the build.

After editing, build to a fresh folder and run `tools/verify.py ../site-output --write-lock` to prepare a new artifact lock for review. The public commit, the file manifest and the artifact fingerprint must all be reviewed together. Follow the owner approval rule in `CLAUDE.md`. The Pages workflow runs on manual dispatch only, with the approved full commit and artifact fingerprint. No action runs automatically on a push.
