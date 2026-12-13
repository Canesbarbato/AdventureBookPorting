# Legacy Local HTML Importer

This directory contains a generic HTML importer retained for compatibility. It is not the Book 1 source pipeline. Book 1 uses `tools/parse_sourcebook.py` to extract draft JSON and `tools/normalize_adventure.py` to produce semantic adventure JSON.

## Book 1 source pipeline

```bash
python3 tools/parse_sourcebook.py sourceBook/flightfromthedark/lw/01fftd \
  --output sourceBook/sourceJson/flight-from-the-dark.draft.json
python3 tools/normalize_adventure.py \
  --input sourceBook/sourceJson/flight-from-the-dark.draft.json \
  --output sourceBook/sourceJson/flight-from-the-dark.semantic.json
```

Keep all source-derived text, metadata, JSON, and images under `sourceBook/`. Do not publish or bundle them without confirming the applicable license. The legacy importer is not used to parse Book 1 content.

## Legacy importer behavior

The CLI accepts a local HTML directory and supports `--out` and `--id`. Its default output is kept under `sourceBook/sourceJson/`; use the canonical Python pipeline for Book 1 instead.
