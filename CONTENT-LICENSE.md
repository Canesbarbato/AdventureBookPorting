# Content Licensing Policy

This repository contains the **Chronicle Engine** web application (source code, UI, game engine, and local importer tooling).

## Separation of Engine and Book Content

- **Engine & UI code**: Original software written for running solo gamebook adventures from structured JSON.
- **Adventure content & illustrations**: Not bundled in version control by default.

## Rights & Distribution Terms

Real Lone Wolf book text, illustrations, and digital editions published by Project Aon are **not** unrestricted public-domain works—they remain subject to their respective copyright notices and the **Project Aon License** (which grants specific non-commercial distribution permissions only under strict conditions, including preserving required attribution, license text, and non-commercial restrictions).

Accordingly:

1. Real book files, illustrations, and locally generated adventure JSON belong under `sourceBook/` and are excluded via `.gitignore`.
2. Do not commit, publish, or redistribute copyrighted book text, illustrations, EPUBs, or PDFs in this repository without verifying and complying with the applicable rights and distribution terms.
3. `tools/parse_sourcebook.py` and `tools/normalize_adventure.py` process local files only. In development, Vite may serve local normalized JSON and illustrations to the local browser; the development middleware is not part of production builds.
