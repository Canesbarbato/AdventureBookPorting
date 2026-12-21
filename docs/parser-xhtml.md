# Browser XHTML parser

Run `npm run audit:books` from the repository root to inspect all locally available Project Aon books. The report lists each book's graph, diagnostics, and combat `specialRules` with section IDs and source text. The known disconnected `10tdot/section-30` is recorded in the test expectation. Add new exceptions only after checking the source.

## Source structure

Import a folder or EPUB with numbered `sectN.htm` pages. Each playable section should contain `.maintext` (optionally `.table-responsive`) and a numeric heading. Use `<p>` for narrative, `<p class="choice"><a href="sectN.htm">…</a></p>` for routes, and `<p class="combat">Name: COMBAT SKILL N ENDURANCE N</p>` for opponents. Multiple combat paragraphs are retained in source order. The parser recognizes explicit dice ranges and numbered puzzle notes. Keep illustrations alongside the pages and give images useful alternative text.

## Diagnostics

- `UNRESOLVED_CHOICE_TARGET`: a choice paragraph could not be linked to a numbered section.
- `UNRESOLVED_RANDOM_TABLE`: the section mentions the Random Number Table without parseable outcome ranges.
- `BROKEN_LINK`: a linked section is absent.
- `MANUAL_EFFECT_REVIEW`: combat or effects need inspection.
- `IGNORED_REFERENCE_PAGE`: front matter was intentionally excluded.

Combat `specialRules` are source reminders, not executed game rules. Review them before treating an imported encounter as fully playable. Choices and puzzle outcomes are checked by the graph audit; unreachable nodes are reported separately.
