"""Shared Book 1 item carrying rules for parser and normalizer outputs."""

from __future__ import annotations

ITEM_CARRYING_LOCATIONS = {
    "axe": "weapons",
    "broadsword": "weapons",
    "dagger": "weapons",
    "mace": "weapons",
    "quarterstaff": "weapons",
    "short-sword": "weapons",
    "spear": "weapons",
    "sword": "weapons",
    "warhammer": "weapons",
    "helmet": "head",
    "chainmail-waistcoat": "body",
    "gold-crowns": "beltPouch",
    "meal": "backpack",
    "healing-potion": "backpack",
    "laumspur": "backpack",
    "torch": "backpack",
    "tinderbox": "backpack",
    "backpack": "backpack",
    "map-of-sommerlund": "specialItems",
    "message": "specialItems",
    "tomb-guardian-gems": "specialItems",
    "crystal-star-pendant": "specialItems",
    "iron-lantern": "specialItems",
    "random-backpack-item": "backpack",
}


def item_location(item_id: str | None) -> str:
    """Return the runtime inventory location used by normalized effects."""
    return ITEM_CARRYING_LOCATIONS.get(item_id or "", "specialItems")
