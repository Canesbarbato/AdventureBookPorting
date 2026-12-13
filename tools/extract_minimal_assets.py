#!/usr/bin/env python3
"""Create the reduced active PNG template kit from the approved layouts."""

from pathlib import Path

from extract_layout_assets import (
    ACTION_CHART,
    COMBAT,
    EQUIPMENT,
    IDENTITY,
    MODE,
    RANDOM,
    crop,
)


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "design/assets/templates-minimal"


ASSETS = {
    IDENTITY: {
        "shared/header-ribbon.png": (50, 100, 810, 330),
        "shared/stepper.png": (15, 360, 837, 540),
        "shared/content-panel.png": (45, 1335, 807, 1630),
        "shared/stat-plaque.png": (15, 720, 837, 1215),
        "shared/action-ribbon.png": (15, 1180, 837, 1395),
        "shared/ornament-divider.png": (0, 1740, 852, 1846),
        "shared/selection-tile.png": (20, 600, 435, 780),
    },
    EQUIPMENT: {
        "shared/item-slot.png": (20, 525, 325, 700),
    },
    MODE: {
        "shared/mode-panel.png": (15, 520, 837, 925),
    },
    ACTION_CHART: {
        "play/character-plate.png": (215, 125, 730, 540),
        "play/bottom-navigation.png": (0, 1360, 941, 1672),
    },
    COMBAT: {
        "play/combat-ratio-panel.png": (170, 430, 855, 700),
        "play/combatant-plate.png": (70, 130, 955, 500),
    },
    RANDOM: {
        "play/random-table.png": (120, 100, 910, 640),
        "play/random-token.png": (220, 390, 835, 960),
    },
}


def main() -> None:
    count = 0
    for source, definitions in ASSETS.items():
        for destination, box in definitions.items():
            crop(source, OUT / destination, box)
            count += 1
    print(f"Exported {count} active PNG templates to {OUT}")


if __name__ == "__main__":
    main()
