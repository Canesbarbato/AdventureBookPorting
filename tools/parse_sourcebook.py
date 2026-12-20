#!/usr/bin/env python3
"""Parse a Project Aon-style XHTML export into local draft adventure JSON.

This tool is intentionally separate from the web application. Its output may
contain source text and must not be copied into a public build without checking
the source license and obtaining any required permission.
"""

from __future__ import annotations

import argparse
import json
import re
from html import unescape
from html.parser import HTMLParser
from pathlib import Path

from item_rules import item_location


SECTION_FILE = re.compile(r"^sect(?P<number>\d+)\.htm$", re.IGNORECASE)
SECTION_LINK = re.compile(r"^sect(?P<number>\d+)\.htm$", re.IGNORECASE)
CHOICE_REFERENCE = re.compile(
    r"(?:,?\s*(?:turn|go|proceed)\s+to\s+\d+\.?\s*)$",
    re.IGNORECASE,
)
ITEM_ACQUISITION_RE = re.compile(
    r"\byou\s+(?:(?:also|then|now)\s+)*(?:"
    r"have\s+(?:received|gained|got|found|stolen|taken|obtained|acquired|"
    r"been\s+(?:given|awarded|handed|granted))|"
    r"are\s+(?:given|awarded|handed|granted)|"
    r"were\s+(?:given|awarded|handed|granted)|"
    r"receive|received|gain|gained|get|got|find|found|steal|stole|"
    r"take|took|pick\s+up|picked\s+up|collect|collected|"
    r"obtain|obtained|acquire|acquired|claim|claimed"
    r")\b",
    re.IGNORECASE,
)
CONDITIONAL_ACQUISITION_RE = re.compile(
    r"\b(?:if|unless|when|whenever|provided|assuming)\b",
    re.IGNORECASE,
)
ITEM_ACQUISITION_ALIASES = [
    ("map-of-sommerlund", re.compile(r"\bmap\s+of\s+sommerlund\b", re.IGNORECASE)),
    ("chainmail-waistcoat", re.compile(r"\bchain[\s-]?mail\s+waistcoat\b", re.IGNORECASE)),
    ("healing-potion", re.compile(r"\bhealing\s+potion(?:s)?\b", re.IGNORECASE)),
    ("quarterstaff", re.compile(r"\bquarterstaffs?\b", re.IGNORECASE)),
    ("broadsword", re.compile(r"\bbroadswords?\b", re.IGNORECASE)),
    ("warhammer", re.compile(r"\bwarhammers?\b", re.IGNORECASE)),
    ("gold-crowns", re.compile(r"\bgold\s+crown(?:s)?\b", re.IGNORECASE)),
    ("short-sword", re.compile(r"\bshort\s+swords?\b", re.IGNORECASE)),
    ("iron-lantern", re.compile(r"\b(?:iron\s+)?lanterns?\b", re.IGNORECASE)),
    ("axe", re.compile(r"\baxes?\b", re.IGNORECASE)),
    ("sword", re.compile(r"\bswords?\b", re.IGNORECASE)),
    ("mace", re.compile(r"\bmaces?\b", re.IGNORECASE)),
    ("spear", re.compile(r"\bspears?\b", re.IGNORECASE)),
    ("dagger", re.compile(r"\bdaggers?\b", re.IGNORECASE)),
    ("helmet", re.compile(r"\bhelmets?\b", re.IGNORECASE)),
    ("meal", re.compile(r"\bmeals?\b", re.IGNORECASE)),
]
ITEM_EVENT_ALIASES = ITEM_ACQUISITION_ALIASES + [
    ("laumspur", re.compile(r"\blaumspur\b", re.IGNORECASE)),
    ("torch", re.compile(r"\btorch(?:es)?\b", re.IGNORECASE)),
    ("tinderbox", re.compile(r"\btinderbox(?:es)?\b", re.IGNORECASE)),
    ("backpack", re.compile(r"\bbackpacks?\b", re.IGNORECASE)),
    ("tomb-guardian-gems", re.compile(r"\btomb\s+guardian\s+gems?\b", re.IGNORECASE)),
    ("message", re.compile(r"\bmessage\b", re.IGNORECASE)),
    ("crystal-star-pendant", re.compile(r"\bcrystal\s+star(?:\s+pendant)?\b", re.IGNORECASE)),
]
ITEM_REMOVE_RE = re.compile(
    r"\b(?:erase|discard|drop|drops|dropped|lose|loses|lost|give|gives|gave|leave|leaves|left)\b",
    re.IGNORECASE,
)
ITEM_USE_RE = re.compile(
    r"\b(?:eat|eats|eating|eaten|use|uses|using|drink|drinks|drank|swallow|swallows|swallowed)\b",
    re.IGNORECASE,
)
MEAL_CONSUMPTION_RE = re.compile(
    r"(?:\byou\b[^.]{0,50}\b(?:eat|eats|eating)\b|"
    r"\b(?:must|should|need to|have to)\s+(?:now\s+)?eat\b|"
    r"^\s*eat\b)",
    re.IGNORECASE,
)
ITEM_ADD_RE = re.compile(
    r"\b(?:find|finds|found|discover|discovers|discovered|reveal|reveals|revealed|"
    r"pick\s+up|picks\s+up|picked\s+up|take|takes|took|taken|keep|keeps|kept|"
    r"given|give|gives|receive|receives|received|gain|gains|gained|get|gets|got|"
    r"steal|steals|stole|gather|gathers|gathered|"
    r"scrape|scrapes|scraped|place|places|placed|slip|slips|slipped|"
    r"wear|wears|wore|put|puts|mark|marks|marked|claim|claims|claimed)\b",
    re.IGNORECASE,
)
ACQUISITION_QUANTITIES = {
    "a": 1,
    "an": 1,
    "one": 1,
    "single": 1,
    "another": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
}
ACQUISITION_QUANTITY_RE = re.compile(
    r"\b(?P<quantity>\d+|a|an|one|single|another|two|three|four|five|"
    r"six|seven|eight|nine|ten)\s+(?:of\s+the\s+)?$",
    re.IGNORECASE,
)

REFERENCE_FILES = [
    "gamerulz.htm",
    "discplnz.htm",
    "equipmnt.htm",
    "cmbtrulz.htm",
    "crsumary.htm",
    "crtable.htm",
    "random.htm",
    "levels.htm",
    "kaiwisdm.htm",
    "action.htm",
]

FRONT_MATTER_FILES = [
    "title.htm",
    "tssf.htm",
    "dedicate.htm",
]


class SectionParser(HTMLParser):
    """Extract main text paragraphs and choice links from one XHTML section."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.in_main = False
        self.main_depth = 0
        self.paragraph_depth = 0
        self.current_paragraph: list[str] = []
        self.current_paragraph_class = ""
        self.paragraphs: list[dict] = []
        self.illustrations: list[dict] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attributes = dict(attrs)
        if tag == "div" and attributes.get("class") == "maintext table-responsive":
            self.in_main = True
            self.main_depth = 1
            return

        if not self.in_main:
            return

        if tag == "img" and attributes.get("class") == "img-responsive":
            src = attributes.get("src")
            if src:
                self.illustrations.append({"asset": src, "alt": attributes.get("alt", "")})

        if tag == "div":
            self.main_depth += 1
        elif tag == "p" and self.paragraph_depth == 0:
            self.paragraph_depth = 1
            self.current_paragraph = []
            self.current_paragraph_class = attributes.get("class", "") or ""
        elif self.paragraph_depth and tag == "a":
            href = attributes.get("href")
            if href:
                self.current_paragraph.append(f"[link:{href}]")

    def handle_endtag(self, tag: str) -> None:
        if not self.in_main:
            return

        if tag == "p" and self.paragraph_depth:
            text = self._clean_text("".join(self.current_paragraph))
            if text:
                target = None
                match = re.search(r"\[link:(sect\d+\.htm)\]", text, re.IGNORECASE)
                if match:
                    target_match = SECTION_LINK.match(match.group(1))
                    target = int(target_match.group("number")) if target_match else None
                self.paragraphs.append(
                    {
                        "text": re.sub(r"\[link:sect\d+\.htm\]", "", text).strip(),
                        "kind": "choice" if self.current_paragraph_class == "choice" else "text",
                        "target": target,
                    }
                )
            self.current_paragraph = []
            self.current_paragraph_class = ""
            self.paragraph_depth = 0
        elif tag == "div":
            self.main_depth -= 1
            if self.main_depth == 0:
                self.in_main = False

    def handle_data(self, data: str) -> None:
        if self.in_main and self.paragraph_depth:
            self.current_paragraph.append(data)

    @staticmethod
    def _clean_text(value: str) -> str:
        value = unescape(value)
        value = re.sub(r"\s+", " ", value)
        return value.strip()


def parse_section(path: Path) -> dict:
    match = SECTION_FILE.match(path.name)
    if not match:
        raise ValueError(f"Not a numbered section: {path}")

    number = int(match.group("number"))
    parser = SectionParser()
    parser.feed(path.read_text(encoding="utf-8"))

    body = [item["text"] for item in parser.paragraphs if item["kind"] == "text"]
    choices = [
        {
            "label": CHOICE_REFERENCE.sub("", item["text"]).strip(),
            "target": f"section-{item['target']}",
        }
        for item in parser.paragraphs
        if item["kind"] == "choice" and item["target"] is not None
    ]
    item_acquisitions = extract_item_acquisitions(body)
    item_events = extract_item_events(body)
    interactions = build_item_interactions(item_events)
    interaction_item_ids = {
        effect.get("itemId")
        for interaction in interactions
        for option in interaction.get("options", [])
        for effect in option.get("effects", [])
        if effect.get("itemId")
    }
    interaction_mentions_gold = any(
        re.search(r"\b(?:gold|crowns)\b", interaction.get("sourceText", ""), re.IGNORECASE)
        for interaction in interactions
    )
    automatic_effects = [
        event_to_effect(event)
        for event in item_events
        if not event.get("reviewRequired")
        and event.get("itemId") not in interaction_item_ids
        and not (interaction_mentions_gold and event.get("itemId") == "gold-crowns")
    ]

    return {
        "id": f"section-{number}",
        "sourceReference": str(number),
        "text": body,
        "choices": choices,
        "itemAcquisitions": item_acquisitions,
        "itemEvents": item_events,
        "effects": automatic_effects,
        "interactions": interactions,
        "terminal": not choices,
        "illustrations": [_illustration_metadata(item) for item in parser.illustrations],
    }


def event_to_effect(event: dict) -> dict:
    """Convert a high-confidence parser event into a runtime effect."""
    effect = {
        key: value
        for key, value in event.items()
        if key in {"type", "itemId", "quantity", "locations", "actionChart"}
    }
    effect.pop("confidence", None)
    effect.pop("reviewRequired", None)
    if effect.get("type") in {"addItem", "removeItem"}:
        effect["location"] = item_location(effect.get("itemId"))
    return effect


def build_item_interactions(events: list[dict]) -> list[dict]:
    """Turn review events into renderer-ready, still-auditable interactions."""
    review_events = [event for event in events if event.get("reviewRequired")]
    grouped: dict[tuple[str, int | str], list[dict]] = {}
    for event in review_events:
        paragraph_index = event.get("paragraphIndex")
        key = (
            "paragraph",
            paragraph_index if isinstance(paragraph_index, int) else event.get("sourceText", ""),
        )
        grouped.setdefault(key, []).append(event)

    interactions: list[dict] = []
    for index, group in enumerate(grouped.values(), start=1):
        source_text = max(
            (event.get("sourceText", "") for event in group),
            key=lambda text: (
                bool(re.search(r"\b(?:may|either|both|take|keep)\b", text, re.IGNORECASE)),
                bool(re.search(r"\baction chart\b", text, re.IGNORECASE)),
                len(text),
            ),
        )
        if any(event.get("itemId") == "random-backpack-item" for event in group):
            interactions.append({
                "id": f"item-interaction-{index}",
                "type": "itemSelection",
                "prompt": source_text,
                "selectionMode": "single",
                "source": "backpack",
                "effects": [{"type": "removeSelectedItem", "location": "backpack", "quantity": 1}],
                "reviewRequired": True,
                "sourceText": source_text,
            })
            continue

        item_ids = []
        for event in group:
            item_id = event.get("itemId")
            if item_id and item_id not in item_ids:
                item_ids.append(item_id)
        if not item_ids:
            continue

        if all(event.get("type") == "removeItem" for event in group):
            options = []
            handled_item_ids: set[str] = set()
            for event in group:
                item_id = event.get("itemId")
                if not item_id or item_id in handled_item_ids:
                    continue
                handled_item_ids.add(item_id)
                remove_effect = {
                    "type": "removeItem",
                    "itemId": item_id,
                    "quantity": event.get("quantity", 1),
                    "location": item_location(item_id),
                }
                if event.get("actionChart"):
                    remove_effect["actionChart"] = True
                options.append({
                    "id": f"remove-{item_id}",
                    "label": f"Discard the {display_item_name(item_id)}",
                    "conditions": [{"type": "hasItem", "itemId": item_id}],
                    "effects": [remove_effect],
                })
            options.append({
                "id": "keep-items",
                "label": "Keep the items",
                "effects": [],
            })
            interactions.append({
                "id": f"item-interaction-{index}",
                "type": "itemChoice",
                "prompt": source_text,
                "selectionMode": "single",
                "options": options,
                "reviewRequired": True,
                "sourceText": source_text,
            })
            continue

        action_chart = bool(
            re.search(r"\baction chart\b", source_text, re.IGNORECASE)
            or any(event.get("actionChart") for event in group)
        )
        mentions_gold = bool(re.search(r"\b(?:gold|crowns)\b", source_text, re.IGNORECASE))
        shared_gold_event = max(
            (
                event
                for event in events
                if event.get("type") == "addItem"
                and event.get("itemId") == "gold-crowns"
            ),
            key=lambda event: event.get("quantity", 0),
            default=None,
        )
        shared_effects: list[dict] = []
        if mentions_gold:
            if shared_gold_event and shared_gold_event.get("quantity"):
                gold_effect = event_to_effect(shared_gold_event)
                if action_chart:
                    gold_effect["actionChart"] = True
                shared_effects.append(gold_effect)
            else:
                shared_effects.append({
                    "type": "addGold",
                    "amount": None,
                    "reviewRequired": True,
                    "sourceText": source_text,
                })

        options = []
        optional_item_ids = [
            item_id
            for item_id in item_ids
            if not (item_id == "gold-crowns" and shared_effects)
        ]

        def add_item_effect(item_id: str) -> dict:
            effect = {
                "type": "addItem",
                "itemId": item_id,
                "location": item_location(item_id),
                "quantity": 1,
            }
            if action_chart:
                effect["actionChart"] = True
            return effect

        def item_conditions(item_ids_to_check: list[str]) -> list[dict]:
            conditions = [
                {"type": "canCarry", "itemId": item_id}
                for item_id in item_ids_to_check
            ]
            if shared_effects and shared_gold_event:
                conditions.append({
                    "type": "canCarry",
                    "itemId": "gold-crowns",
                    "quantity": shared_gold_event.get("quantity", 1),
                })
            return conditions

        if re.search(r"\beither\b.*\bor\b", source_text, re.IGNORECASE):
            for item_id in optional_item_ids:
                options.append({
                    "id": f"take-{item_id}",
                    "label": f"Take the {display_item_name(item_id)}",
                    "conditions": item_conditions([item_id]),
                    "effects": [add_item_effect(item_id)],
                })
        elif (
            re.search(r"\bboth\b", source_text, re.IGNORECASE)
            or re.search(r"\btake\s+them\b.*\band\b", source_text, re.IGNORECASE)
        ):
            take_all_effects = [
                add_item_effect(item_id) for item_id in optional_item_ids
            ]
            take_all_conditions = item_conditions(optional_item_ids)
            if take_all_effects:
                options.append({
                    "id": "take-all",
                    "label": (
                        f"Take both the Gold Crowns and the {display_item_name(optional_item_ids[0])}"
                        if mentions_gold and len(optional_item_ids) == 1
                        else f"Take the {', '.join(display_item_name(item_id) for item_id in optional_item_ids)}"
                    ),
                    "conditions": take_all_conditions,
                    "effects": take_all_effects,
                })
        else:
            for item_id in optional_item_ids:
                options.append({
                    "id": f"take-{item_id}",
                    "label": f"Take the {display_item_name(item_id)}",
                    "conditions": item_conditions([item_id]),
                    "effects": [add_item_effect(item_id)],
                })

        if not options and shared_effects:
            options.append({
                "id": "take-gold-crowns",
                "label": "Take the Gold Crowns",
                "effects": [],
            })
        options.append({"id": "leave-items", "label": "Leave the items", "effects": []})
        if shared_effects:
            for option in options:
                if option["id"] != "leave-items":
                    option["effects"] = shared_effects + option.get("effects", [])
        interactions.append({
            "id": f"item-interaction-{index}",
            "type": "itemChoice",
            "prompt": source_text,
            "selectionMode": "single",
            "options": options,
            "reviewRequired": True,
            "sourceText": source_text,
        })
    return interactions


def display_item_name(item_id: str) -> str:
    return item_id.replace("-", " ").title()


def item_mentions(sentence: str) -> list[tuple[str, re.Match[str]]]:
    """Return item mentions with overlapping aliases (for example Short Sword) collapsed."""
    claimed_ranges: list[tuple[int, int]] = []
    mentions: list[tuple[str, re.Match[str]]] = []
    for item_id, pattern in ITEM_EVENT_ALIASES:
        for match in pattern.finditer(sentence):
            if any(start < match.end() and match.start() < end for start, end in claimed_ranges):
                continue
            claimed_ranges.append((match.start(), match.end()))
            mentions.append((item_id, match))
    return sorted(mentions, key=lambda mention: mention[1].start())


def extract_item_events(paragraphs: list[str]) -> list[dict]:
    """Extract additions, removals, consumption, and inventory resets for review."""
    events: list[dict] = []
    for paragraph_index, paragraph in enumerate(paragraphs):
        sentences = re.split(r"(?<=[.!?])\s+", paragraph)
        paragraph_optional = bool(re.search(
            r"\b(?:may|if you wish|if you choose|if you decide|decide whether or not to keep)\b",
            paragraph,
            re.IGNORECASE,
        ))
        for sentence_index, sentence in enumerate(sentences):
            if not sentence.strip():
                continue
            optional = paragraph_optional or bool(re.search(r"\b(?:may|if you wish|if you choose|if you decide)\b", sentence, re.IGNORECASE))
            clear_inventory = re.search(r"erase all (?:your )?weapons and backpack items|erase all.*backpack", sentence, re.IGNORECASE)
            take_inventory = re.search(r"\b(?:take|takes|took) your backpack and weapons\b", sentence, re.IGNORECASE)
            if clear_inventory:
                events.append({
                    "type": "clearInventory",
                    "locations": ["weapons", "backpack"],
                    "confidence": "high",
                    "reviewRequired": False,
                    "sourceText": sentence.strip(),
                    "paragraphIndex": paragraph_index,
                })

            if take_inventory:
                events.append({
                    "type": "clearInventory",
                    "locations": ["backpack", "weapons"],
                    "confidence": "high",
                    "reviewRequired": False,
                    "sourceText": sentence.strip(),
                    "paragraphIndex": paragraph_index,
                })
                continue

            mentions = item_mentions(sentence)
            mentions_with_previous: list[tuple[str, re.Match[str], str, bool, str]] = [
                (item_id, match, sentence.strip(), False, sentence)
                for item_id, match in mentions
            ]
            if sentence_index > 0:
                previous_sentence = sentences[sentence_index - 1]
                if re.search(r"\b(?:take|takes|took)\s+(?:them|it)\b", sentence, re.IGNORECASE):
                    mentions_with_previous.extend(
                        (
                            item_id,
                            match,
                            f"{previous_sentence.strip()} {sentence.strip()}",
                            False,
                            previous_sentence,
                        )
                        for item_id, match in item_mentions(previous_sentence)
                        if item_id not in {"backpack", "meal"}
                    )
                if re.search(
                    r"\bmark\s+(?:this|these|it|them)\s+on\s+(?:your\s+)?(?:kai\s+)?action chart\b",
                    sentence,
                    re.IGNORECASE,
                ):
                    mentions_with_previous.extend(
                        (
                            item_id,
                            match,
                            f"{previous_sentence.strip()} {sentence.strip()}",
                            True,
                            previous_sentence,
                        )
                        for item_id, match in item_mentions(previous_sentence)
                        if item_id != "backpack"
                    )

            action_chart_in_paragraph = bool(
                re.search(r"\baction chart\b", paragraph, re.IGNORECASE)
            )
            unique_mentions: dict[str, tuple[re.Match[str], str, bool, str]] = {}
            for item_id, match, source_text, from_action_chart, item_sentence in mentions_with_previous:
                existing = unique_mentions.get(item_id)
                if existing is None or from_action_chart:
                    unique_mentions[item_id] = (
                        match,
                        source_text,
                        from_action_chart,
                        item_sentence,
                    )

            for item_id, (
                match,
                source_text,
                from_action_chart,
                item_sentence,
            ) in unique_mentions.items():
                if item_id == "backpack" and (
                    not re.search(r"\b(?:find|found|discover|discovered|two|three|four|five|a|an)\s+(?:\w+\s+)*backpacks?\b", sentence, re.IGNORECASE)
                    or re.search(r"\b(?:in|into|from|of|no longer have|have no)\s+(?:your\s+)?backpack\b|\bsingle backpack item\b", sentence, re.IGNORECASE)
                ):
                    continue
                if re.search(r"\b(?:do not|don't|never|not)\b[^.]{0,40}\bfind\b", sentence, re.IGNORECASE) and item_id == "gold-crowns":
                    continue
                preceding_item_text = item_sentence[:match.start()]
                if re.search(
                    r"\b(?:no|not|never|without|neither)\s+(?:a|an|any|the)?\s*$",
                    preceding_item_text,
                    re.IGNORECASE,
                ):
                    continue
                before = item_sentence[: match.start()]
                quantity_match = ACQUISITION_QUANTITY_RE.search(before)
                quantity_token = quantity_match.group("quantity").lower() if quantity_match else ""
                quantity = (
                    int(quantity_token)
                    if quantity_token.isdigit()
                    else ACQUISITION_QUANTITIES.get(quantity_token, 1)
                )

                if item_id == "meal" and MEAL_CONSUMPTION_RE.search(sentence):
                    event_type = "consumeMeal"
                elif item_id == "meal" and re.search(r"\bmust\s+(?:now\s+)?take\s+(?:a\s+)?meal\b", sentence, re.IGNORECASE):
                    event_type = "consumeMeal"
                elif item_id == "healing-potion" and ITEM_USE_RE.search(sentence) and re.search(r"\b(?:use|drink|swallow)", sentence, re.IGNORECASE):
                    event_type = "consumePotion"
                elif ITEM_REMOVE_RE.search(sentence) and not re.search(r"\bgives you\b", sentence, re.IGNORECASE):
                    event_type = "removeItem"
                elif ITEM_ADD_RE.search(sentence) or from_action_chart:
                    event_type = "addItem"
                else:
                    continue
                if event_type == "addItem" and event_add_is_negated(sentence):
                    continue

                if from_action_chart:
                    prior_event = next(
                        (
                            existing
                            for existing in reversed(events)
                            if existing.get("paragraphIndex") == paragraph_index
                            and existing.get("itemId") == item_id
                            and existing.get("type") == "addItem"
                        ),
                        None,
                    )
                    if prior_event:
                        prior_event["actionChart"] = True
                        prior_event["sourceText"] = source_text
                        if optional:
                            prior_event["optional"] = True
                            prior_event["reviewRequired"] = True
                            prior_event["confidence"] = "review"
                        continue

                if item_id == "meal" and event_type == "addItem" and quantity == 1:
                    meal_quantity = re.search(r"\b(?:one|a|an)\s+meal\b", sentence, re.IGNORECASE)
                    if meal_quantity:
                        quantity = 1
                event = {
                    "type": event_type,
                    "itemId": item_id,
                    "quantity": max(quantity, 1),
                    "confidence": "review" if optional else "high",
                    "reviewRequired": optional,
                    "sourceText": source_text,
                    "paragraphIndex": paragraph_index,
                }
                if action_chart_in_paragraph or from_action_chart:
                    event["actionChart"] = True
                if optional:
                    event["optional"] = True
                events.append(event)

            if re.search(r"\bone item is stolen from your backpack\b", sentence, re.IGNORECASE):
                events.append({
                    "type": "removeItem",
                    "itemId": "random-backpack-item",
                    "quantity": 1,
                    "confidence": "high",
                    "reviewRequired": True,
                    "sourceText": sentence.strip(),
                    "paragraphIndex": paragraph_index,
                })
            if re.search(r"\b(?:take|takes) your backpack and weapons\b", sentence, re.IGNORECASE):
                events.append({
                    "type": "clearInventory",
                    "locations": ["backpack", "weapons"],
                    "confidence": "high",
                    "reviewRequired": False,
                    "sourceText": sentence.strip(),
                    "paragraphIndex": paragraph_index,
                })

    return events


def event_add_is_negated(sentence: str) -> bool:
    return bool(
        re.search(
            r"\b(?:do not|don't|never)\s+(?:get|find|take|keep|receive|claim|pick up)\b",
            sentence,
            re.IGNORECASE,
        )
        or re.search(
            r"\bif\s+you\s+(?:get|find|take|receive|claim|pick up)\b",
            sentence,
            re.IGNORECASE,
        )
    )


def extract_item_acquisitions(paragraphs: list[str]) -> list[dict]:
    """Find explicit acquisitions of items currently supported by the game model."""
    acquisitions: list[dict] = []

    for paragraph in paragraphs:
        actions = list(ITEM_ACQUISITION_RE.finditer(paragraph))
        for action_index, action in enumerate(actions):
            sentence_start = max(
                (paragraph.rfind(mark, 0, action.start()) for mark in ".!?;"),
                default=-1,
            ) + 1
            preceding_clause = paragraph[sentence_start : action.start()]
            sentence_end = min(
                (
                    position
                    for mark in ".!?;"
                    if (position := paragraph.find(mark, action.end())) != -1
                ),
                default=len(paragraph),
            )
            if action_index + 1 < len(actions):
                sentence_end = min(sentence_end, actions[action_index + 1].start())
            tail = paragraph[action.end() : sentence_end]
            if (
                CONDITIONAL_ACQUISITION_RE.search(preceding_clause)
                or CONDITIONAL_ACQUISITION_RE.search(tail)
                or re.search(r"\bor\b", tail, re.IGNORECASE)
            ):
                continue

            item_matches = [
                (match.start(), match.end(), item_id, match)
                for item_id, pattern in ITEM_ACQUISITION_ALIASES
                for match in pattern.finditer(tail)
            ]
            item_matches.sort(key=lambda item: (item[0], -(item[1] - item[0])))
            claimed_ranges: list[tuple[int, int]] = []
            for start, end, item_id, item_match in item_matches:
                if any(
                    start < claimed_end and end > claimed_start
                    for claimed_start, claimed_end in claimed_ranges
                ):
                    continue
                claimed_ranges.append((start, end))
                preceding_item_text = tail[: item_match.start()]
                if re.search(
                    r"\b(?:no|not|never|without|neither)\s+(?:a|an|any|the)?\s*$",
                    preceding_item_text,
                    re.IGNORECASE,
                ):
                    continue

                quantity_match = ACQUISITION_QUANTITY_RE.search(preceding_item_text)
                quantity_token = (
                    quantity_match.group("quantity").lower() if quantity_match else ""
                )
                quantity = (
                    int(quantity_token)
                    if quantity_token.isdigit()
                    else ACQUISITION_QUANTITIES.get(quantity_token, 1)
                )
                if quantity > 0:
                    acquisitions.append({"itemId": item_id, "quantity": quantity})

    return acquisitions


class ReferenceParser(HTMLParser):
    """Extract headings, paragraphs, and illustration assets from a reference page."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.in_main = False
        self.main_depth = 0
        self.capture_tag: str | None = None
        self.capture_text: list[str] = []
        self.entries: list[dict] = []
        self.illustrations: list[dict] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attributes = dict(attrs)
        if tag == "div" and attributes.get("class") == "maintext table-responsive":
            self.in_main = True
            self.main_depth = 1
            return
        if not self.in_main:
            return
        if tag == "div":
            self.main_depth += 1
        elif tag in {"h2", "h3", "h4", "p"} and self.capture_tag is None:
            self.capture_tag = tag
            self.capture_text = []
        elif tag == "img" and attributes.get("class") == "img-responsive":
            src = attributes.get("src")
            if src:
                self.illustrations.append({"asset": src, "alt": attributes.get("alt", "")})

    def handle_data(self, data: str) -> None:
        if self.capture_tag:
            self.capture_text.append(data)

    def handle_endtag(self, tag: str) -> None:
        if self.capture_tag == tag:
            text = re.sub(r"\s+", " ", "".join(self.capture_text)).strip()
            if text:
                self.entries.append({"kind": "heading" if tag.startswith("h") else "paragraph", "level": tag, "text": text})
            self.capture_tag = None
            self.capture_text = []
        elif tag == "div" and self.in_main:
            self.main_depth -= 1
            if self.main_depth == 0:
                self.in_main = False


def _roman(number: int) -> str:
    values = ((10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I"))
    result = ""
    for value, symbol in values:
        while number >= value:
            result += symbol
            number -= value
    return result


def _illustration_metadata(item: dict) -> dict:
    asset = item["asset"]
    stem = Path(asset).stem
    primary = re.fullmatch(r"ill(\d+)", stem, re.IGNORECASE)
    if primary:
        number = int(primary.group(1))
        return {
            "asset": asset,
            "name": f"Illustration {_roman(number)}",
            "category": "primary",
            "contentName": f"Illustration {number}",
            "alt": item["alt"],
        }
    secondary = re.fullmatch(r"small(\d+)", stem, re.IGNORECASE)
    if secondary:
        number = int(secondary.group(1))
        return {
            "asset": asset,
            "name": f"Secondary illustration {number}",
            "category": "secondary",
            "contentName": f"Secondary illustration {number}",
            "alt": item["alt"],
        }
    return {
        "asset": asset,
        "name": f"Illustration asset {stem}",
        "category": "reference",
        "contentName": stem,
        "alt": item["alt"],
    }


def parse_reference_page(path: Path) -> dict:
    parser = ReferenceParser()
    parser.feed(path.read_text(encoding="utf-8"))
    title_match = re.search(r"<title>(.*?)</title>", path.read_text(encoding="utf-8"), re.IGNORECASE | re.DOTALL)
    title = re.sub(r"\s+", " ", title_match.group(1)).strip() if title_match else path.stem
    return {
        "id": path.stem,
        "file": path.name,
        "title": title,
        "entries": parser.entries,
        "illustrations": [_illustration_metadata(item) for item in parser.illustrations],
    }


def parse_book(source_dir: Path) -> dict:
    paths = sorted(
        (path for path in source_dir.iterdir() if SECTION_FILE.match(path.name)),
        key=lambda path: int(SECTION_FILE.match(path.name).group("number")),
    )
    if not paths:
        raise SystemExit(f"No sectN.htm files found in {source_dir}")

    nodes = [parse_section(path) for path in paths]
    references = [
        parse_reference_page(source_dir / filename)
        for filename in REFERENCE_FILES
        if (source_dir / filename).exists()
    ]
    front_matter = [
        parse_reference_page(source_dir / filename)
        for filename in FRONT_MATTER_FILES
        if (source_dir / filename).exists()
    ]
    metadata = parse_book_metadata(source_dir)
    return {
        "id": metadata["id"],
        "title": metadata["title"],
        "series": metadata["series"],
        "bookNumber": metadata.get("bookNumber"),
        "author": metadata.get("author"),
        "sourceFormat": "project-aon-xhtml",
        "startingNode": "section-1",
        "frontMatter": {page["id"]: page for page in front_matter},
        "nodes": {node["id"]: node for node in nodes},
        "references": {page["id"]: page for page in references},
        "parser": {
            "sectionCount": len(nodes),
            "terminalSectionCount": sum(node["terminal"] for node in nodes),
        },
    }


def _slugify(value: str) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return value or "untitled-adventure"


def parse_book_metadata(source_dir: Path) -> dict:
    title_path = source_dir / "title.htm"
    raw = title_path.read_text(encoding="utf-8") if title_path.exists() else ""
    h1_match = re.search(r"<h1[^>]*>(.*?)</h1>", raw, re.IGNORECASE | re.DOTALL)
    title_match = re.search(r"<title[^>]*>(.*?)</title>", raw, re.IGNORECASE | re.DOTALL)
    if h1_match:
        title = re.sub(r"<[^>]+>", "", h1_match.group(1)).strip()
    elif title_match:
        title = re.sub(r"<[^>]+>", "", title_match.group(1)).strip()
        title = re.sub(r"\s*:\s*Title Page\s*$", "", title, flags=re.IGNORECASE)
    else:
        title = source_dir.name
    title = re.sub(r"\s+", " ", unescape(title))
    h2_match = re.search(r"<h2[^>]*>(.*?)</h2>", raw, re.IGNORECASE | re.DOTALL)
    author = re.sub(r"<[^>]+>", "", h2_match.group(1)).strip() if h2_match else None
    author = re.sub(r"\s+", " ", unescape(author)) if author else None
    series = {"lw": "lone-wolf", "gs": "grey-star", "fw": "freeway-warrior"}.get(
        source_dir.parent.name.lower(), source_dir.parent.name.lower()
    )
    number_match = re.match(r"(?P<number>\d+)", source_dir.name)
    return {
        "id": _slugify(title), "title": title, "series": series,
        "bookNumber": int(number_match.group("number")) if number_match else None,
        "author": author,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_dir", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    result = parse_book(args.source_dir)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"Parsed {result['parser']['sectionCount']} sections; "
        f"{result['parser']['terminalSectionCount']} terminal sections."
    )


if __name__ == "__main__":
    main()
