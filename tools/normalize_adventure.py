#!/usr/bin/env python3
"""Normalize draft extracted JSON into semantic runtime Adventure JSON.

Layering:
  Raw XHTML -> parse_sourcebook.py -> draft JSON -> normalize_adventure.py -> semantic JSON

All outputs derived from copyrighted source files must stay under sourceBook/
unless licensing is explicitly addressed.
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any

from item_rules import item_location

LINK_TAG_RE = re.compile(r"\[link:[^\]]+\]")
COMBAT_LINE_RE = re.compile(
    r"^(?P<name>.+?):\s*COMBAT\s+SKILL\s+(?P<cs>\d+)\s+ENDURANCE\s+(?P<end>\d+)\s*$",
    re.IGNORECASE,
)
TURN_REF_RE = re.compile(
    r"(?:,?\s*(?:by\s+)?(?:turn(?:ing)?|go(?:ing)?|proceed(?:ing)?)\s+to\s+\d+\.?\s*)$",
    re.IGNORECASE,
)
INLINE_TURN_REF_RE = re.compile(
    r"\b(?:turn(?:ing)?|go(?:ing)?|proceed(?:ing)?)\s+to\s+\d+\.?",
    re.IGNORECASE,
)
RANGE_CHOICE_RE = re.compile(r"(?P<min>\d)\s*[–-]\s*(?P<max>\d)")
GOLD_REQ_RE = re.compile(r"if you have\s+(\d+)\s+gold\s+crowns", re.IGNORECASE)

DISCIPLINE_PATTERNS = [
    ("sixth-sense", re.compile(r"\bsixth sense\b", re.IGNORECASE)),
    ("tracking", re.compile(r"\btracking\b", re.IGNORECASE)),
    ("camouflage", re.compile(r"\bcamouflage\b", re.IGNORECASE)),
    ("hunting", re.compile(r"\bhunting\b", re.IGNORECASE)),
    ("animal-kinship", re.compile(r"\banimal kinship\b", re.IGNORECASE)),
    ("mind-over-matter", re.compile(r"\bmind over matter\b", re.IGNORECASE)),
    ("healing", re.compile(r"\bhealing\b", re.IGNORECASE)),
    ("weaponskill", re.compile(r"\bweaponskill\b", re.IGNORECASE)),
    ("mindshield", re.compile(r"\bmindshield\b", re.IGNORECASE)),
    ("mindblast", re.compile(r"\bmindblast\b", re.IGNORECASE)),
]


def clean_prose(line: str) -> str:
    text = re.sub(r"\s+", " ", LINK_TAG_RE.sub("", line)).strip()
    text = INLINE_TURN_REF_RE.sub("", text)
    text = TURN_REF_RE.sub("", text)
    text = re.sub(r"\s+([,;:.!?])", r"\1", text)
    return re.sub(r"[,;:]\s*$", "", text).strip()


def normalize_interaction(interaction: dict[str, Any]) -> dict[str, Any]:
    normalized = dict(interaction)
    if isinstance(normalized.get("prompt"), str):
        normalized["prompt"] = clean_prose(normalized["prompt"])

    options = normalized.get("options")
    if isinstance(options, list):
        normalized["options"] = [
            {
                **option,
                **(
                    {"label": clean_prose(option["label"])}
                    if isinstance(option.get("label"), str)
                    else {}
                ),
            }
            for option in options
            if isinstance(option, dict)
        ]
    return normalized


def normalize_item_acquisitions(acquisitions: list[Any]) -> list[dict[str, Any]]:
    effects: list[dict[str, Any]] = []
    for acquisition in acquisitions:
        if not isinstance(acquisition, dict):
            continue
        item_id = acquisition.get("itemId")
        quantity = acquisition.get("quantity", 1)
        if (
            not isinstance(item_id, str)
            or not item_id
            or not isinstance(quantity, int)
            or isinstance(quantity, bool)
            or quantity <= 0
        ):
            continue

        effect = {
            "type": "addItem",
            "itemId": item_id,
            "quantity": quantity,
            "location": item_location(item_id),
        }
        if acquisition.get("actionChart") is True:
            effect["actionChart"] = True
        effects.append(effect)
    return effects


def semanticize_choice_label(raw_label: str) -> str:
    label = clean_prose(raw_label)
    label = TURN_REF_RE.sub("", label).strip()
    label = re.sub(r"\s*\.\s*$", "", label).strip()
    if not label:
        return "Continue"
    return label[0].upper() + label[1:]


def extract_choice_conditions(raw_label: str) -> list[dict[str, Any]]:
    conditions: list[dict[str, Any]] = []
    lower = raw_label.lower()

    # Negative discipline check ("if you do not possess...")
    if "do not have" in lower or "do not possess" in lower or "without the" in lower:
        for disc_id, pattern in DISCIPLINE_PATTERNS:
            if pattern.search(raw_label):
                conditions.append({"type": "lacksDiscipline", "disciplineId": disc_id})
                break
    elif any(
        phrase in lower
        for phrase in ("use your kai discipline", "use the kai discipline", "possess the kai discipline", "have the kai discipline", "if you have")
    ):
        for disc_id, pattern in DISCIPLINE_PATTERNS:
            if pattern.search(raw_label):
                conditions.append({"type": "hasDiscipline", "disciplineId": disc_id})
                break

    gold_match = GOLD_REQ_RE.search(raw_label)
    if gold_match and "do not have" not in lower:
        conditions.append({"type": "minimumGold", "value": int(gold_match.group(1))})

    return conditions


def normalize_node(node_id: str, draft_node: dict[str, Any]) -> dict[str, Any]:
    raw_lines: list[str] = draft_node.get("text", [])
    cleaned_lines: list[str] = []
    combat_entries: list[dict[str, Any]] = []

    for line in raw_lines:
        clean = clean_prose(line)
        if not clean:
            continue
        c_match = COMBAT_LINE_RE.match(clean)
        if c_match:
            combat_entries.append(
                {
                    "id": f"enemy-{node_id}-{len(combat_entries) + 1}",
                    "name": c_match.group("name").strip(),
                    "combatSkill": int(c_match.group("cs")),
                    "endurance": int(c_match.group("end")),
                }
            )
        else:
            cleaned_lines.append(clean)

    full_prose = " ".join(cleaned_lines)
    mindblast_immune = bool(re.search(r"immune\s+to\s+mindblast", full_prose, re.IGNORECASE))

    raw_choices = draft_node.get("choices", [])
    choices: list[dict[str, Any]] = []
    evasion_target: str | None = None
    victory_target: str | None = None

    for idx, raw_choice in enumerate(raw_choices):
        raw_label = raw_choice.get("label", "")
        target = raw_choice.get("target", "")
        label = semanticize_choice_label(raw_label)
        conditions = extract_choice_conditions(raw_label)

        if re.search(r"\bevade\b", raw_label, re.IGNORECASE) and not evasion_target:
            evasion_target = target
        elif not victory_target:
            victory_target = target

        choice_obj: dict[str, Any] = {
            "id": f"{node_id}-choice-{idx + 1}",
            "label": label,
            "target": target,
        }
        if conditions:
            choice_obj["conditions"] = conditions
        choices.append(choice_obj)

    # Detect pure Random Number Table range branching
    dice_check = None
    if len(choices) >= 2 and all(RANGE_CHOICE_RE.search(c["label"]) for c in choices):
        outcomes = []
        for c in choices:
            r_match = RANGE_CHOICE_RE.search(c["label"])
            if r_match:
                outcomes.append(
                    {
                        "min": int(r_match.group("min")),
                        "max": int(r_match.group("max")),
                        "label": c["label"],
                        "target": c["target"],
                    }
                )
        if outcomes:
            dice_check = {
                "prompt": "Pick a number from the Random Number Table (0–9)",
                "rollType": "table",
                "outcomes": outcomes,
            }

    is_terminal = bool(draft_node.get("terminal"))
    ending = None
    if is_terminal:
        if node_id == "section-350" or "begin your adventure with book 2" in full_prose.lower():
            ending = "victory"
        else:
            ending = "death"

    illustrations = [
        {
            "asset": ill["asset"],
            "name": ill["name"],
            "category": ill["category"],
            **({"contentName": ill["contentName"]} if ill.get("contentName") else {}),
            **({"alt": ill["alt"]} if ill.get("alt") else {}),
        }
        for ill in draft_node.get("illustrations", [])
    ]

    normalized: dict[str, Any] = {
        "id": node_id,
        "title": f"Section {draft_node.get('sourceReference', node_id.replace('section-', ''))}",
        "text": cleaned_lines,
        "choices": [] if dice_check else choices,
        "illustrations": illustrations,
        "terminal": is_terminal,
        "sourceReference": draft_node.get("sourceReference"),
    }

    raw_effects = draft_node.get("effects", [])
    item_acquisitions = draft_node.get("itemAcquisitions", [])
    normalized_effects = (
        [effect for effect in raw_effects if isinstance(effect, dict)]
        if isinstance(raw_effects, list)
        else []
    )
    existing_quantities: dict[str, int] = {}
    for effect in normalized_effects:
        item_id = effect.get("itemId")
        if effect.get("type") == "addItem" and isinstance(item_id, str):
            quantity = effect.get("quantity", 1)
            if isinstance(quantity, int) and not isinstance(quantity, bool) and quantity > 0:
                existing_quantities[item_id] = existing_quantities.get(item_id, 0) + quantity
    if isinstance(item_acquisitions, list):
        legacy_effects = normalize_item_acquisitions(item_acquisitions)
        legacy_totals: dict[str, int] = {}
        legacy_templates: dict[str, dict[str, Any]] = {}
        for effect in legacy_effects:
            item_id = effect["itemId"]
            legacy_totals[item_id] = legacy_totals.get(item_id, 0) + effect["quantity"]
            legacy_templates[item_id] = effect
        for item_id, acquired in legacy_totals.items():
            missing = acquired - existing_quantities.get(item_id, 0)
            if missing > 0:
                effect = dict(legacy_templates[item_id])
                effect["quantity"] = missing
                normalized_effects.append(effect)
    normalized["effects"] = normalized_effects

    normalized["itemEvents"] = draft_node.get("itemEvents", [])
    normalized["interactions"] = [
        normalize_interaction(interaction)
        for interaction in draft_node.get("interactions", [])
        if isinstance(interaction, dict)
    ]
    normalized["reviewFlags"] = draft_node.get("reviewFlags", [])

    if ending:
        normalized["ending"] = ending

    if dice_check:
        normalized["diceCheck"] = dice_check

    if combat_entries:
        primary_enemy = combat_entries[0]
        if mindblast_immune:
            primary_enemy["immunities"] = ["mindblast"]
        normalized["combat"] = {
            "enemy": primary_enemy,
            "victoryTarget": victory_target or choices[0]["target"],
            "evasionAllowed": bool(evasion_target),
            **({"evasionTarget": evasion_target} if evasion_target else {}),
        }

    return normalized


def normalize_adventure(draft: dict[str, Any]) -> dict[str, Any]:
    nodes = draft.get("nodes", {})
    normalized_nodes = {
        node_id: normalize_node(node_id, node_data)
        for node_id, node_data in nodes.items()
    }

    book_number = draft.get("bookNumber")
    series = draft.get("series", "lone-wolf")
    if series == "grey-star":
        rule_profile = "grey-star"
    elif series == "freeway-warrior":
        rule_profile = "freeway-warrior"
    elif series == "lone-wolf" and (book_number or 1) <= 5:
        rule_profile = "lone-wolf-kai"
    elif series == "lone-wolf" and (book_number or 0) <= 12:
        rule_profile = "lone-wolf-magnakai"
    elif series == "lone-wolf" and (book_number or 0) <= 20:
        rule_profile = "lone-wolf-grand-master"
    else:
        rule_profile = "lone-wolf-new-order"
    return {
        "id": draft.get("id", "flight-from-the-dark"),
        "title": draft.get("title", "Flight from the Dark"),
        "subtitle": f"{series.replace('-', ' ').title()} Book {book_number} — Semantic Normalized Edition" if book_number else "Semantic Normalized Edition",
        "ruleProfileId": rule_profile,
        "series": series,
        "bookNumber": book_number,
        **({"author": draft["author"]} if draft.get("author") else {}),
        "version": "1.0.0-normalized",
        "summary": (
            f"Normalized solo adventure ({len(normalized_nodes)} sections) derived locally "
            "from parsed sourcebook JSON."
        ),
        "estimatedMinutes": 60,
        "startingNode": draft.get("startingNode", "section-1"),
        "sourceFormat": draft.get("sourceFormat", "project-aon-xhtml"),
        "nodes": normalized_nodes,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--input",
        type=Path,
        default=Path("sourceBook/sourceJson/flight-from-the-dark.draft.json"),
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("sourceBook/sourceJson/flight-from-the-dark.semantic.json"),
    )
    args = parser.parse_args()

    draft = json.loads(args.input.read_text(encoding="utf-8"))
    semantic = normalize_adventure(draft)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(semantic, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    combats = sum(1 for n in semantic["nodes"].values() if "combat" in n)
    checks = sum(1 for n in semantic["nodes"].values() if "diceCheck" in n)
    endings = sum(1 for n in semantic["nodes"].values() if "ending" in n)
    print(
        f"Normalized {len(semantic['nodes'])} nodes "
        f"({combats} combats, {checks} random-table checks, {endings} endings) -> {args.output}"
    )


if __name__ == "__main__":
    main()
