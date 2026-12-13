#!/usr/bin/env python3
"""Extract reusable visual templates from the approved layout PNGs.

The source images are concept boards. These crops are intentionally rough
template references for pixel-art redraws, not production UI assets.
"""

from __future__ import annotations

import binascii
import struct
import zlib
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read_png(path: Path) -> tuple[int, int, list[bytes]]:
    raw = path.read_bytes()
    if raw[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"Not a PNG: {path}")
    offset = 8
    width = height = None
    bit_depth = color_type = None
    idat = bytearray()
    while offset < len(raw):
        length = struct.unpack(">I", raw[offset : offset + 4])[0]
        kind = raw[offset + 4 : offset + 8]
        data = raw[offset + 8 : offset + 8 + length]
        offset += 12 + length
        if kind == b"IHDR":
            width, height, bit_depth, color_type, compression, filtering, interlace = struct.unpack(
                ">IIBBBBB", data
            )
            if bit_depth != 8 or color_type != 2 or interlace != 0:
                raise ValueError("Only non-interlaced 8-bit RGB PNGs are supported")
        elif kind == b"IDAT":
            idat.extend(data)
        elif kind == b"IEND":
            break
    if width is None or height is None:
        raise ValueError(f"Missing PNG header: {path}")

    scanlines = zlib.decompress(bytes(idat))
    stride = width * 3
    rows: list[bytes] = []
    previous = bytearray(stride)
    cursor = 0
    for _ in range(height):
        filter_type = scanlines[cursor]
        cursor += 1
        encoded = bytearray(scanlines[cursor : cursor + stride])
        cursor += stride
        decoded = bytearray(stride)
        for i, value in enumerate(encoded):
            left = decoded[i - 3] if i >= 3 else 0
            above = previous[i]
            upper_left = previous[i - 3] if i >= 3 else 0
            if filter_type == 0:
                result = value
            elif filter_type == 1:
                result = (value + left) & 255
            elif filter_type == 2:
                result = (value + above) & 255
            elif filter_type == 3:
                result = (value + ((left + above) // 2)) & 255
            elif filter_type == 4:
                estimate = left + above - upper_left
                distances = (abs(estimate - left), abs(estimate - above), abs(estimate - upper_left))
                predictor = (left, above, upper_left)[distances.index(min(distances))]
                result = (value + predictor) & 255
            else:
                raise ValueError(f"Unsupported PNG filter: {filter_type}")
            decoded[i] = result
        rows.append(bytes(decoded))
        previous = decoded
    return width, height, rows


def write_png(path: Path, width: int, height: int, rows: list[bytes]) -> None:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", binascii.crc32(kind + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    payload = b"".join(b"\x00" + row for row in rows)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(payload, 9)) + chunk(b"IEND", b""))


def crop(source: Path, destination: Path, box: tuple[int, int, int, int]) -> None:
    width, height, rows = read_png(source)
    left, top, right, bottom = box
    if not (0 <= left < right <= width and 0 <= top < bottom <= height):
        raise ValueError(f"Crop {box} is outside {source} ({width}x{height})")
    cropped = [row[left * 3 : right * 3] for row in rows[top:bottom]]
    write_png(destination, right - left, bottom - top, cropped)


IDENTITY = ROOT / "design/layouts/character-creation/identity/layout.png"
DISCIPLINES = ROOT / "design/layouts/character-creation/disciplines/layout.png"
EQUIPMENT = ROOT / "design/layouts/character-creation/equipment/layout.png"
MODE = ROOT / "design/layouts/character-creation/mode/layout.png"
ADVENTURE = ROOT / "design/layouts/play/adventure/layout.png"
COMBAT = ROOT / "design/layouts/play/combat/layout.png"
ACTION_CHART = ROOT / "design/layouts/play/action-chart/layout.png"
RANDOM = ROOT / "design/layouts/play/random-number/layout.png"


TEMPLATES = {
    IDENTITY: {
        "design/assets/templates/shared/frame.png": (0, 0, 852, 1846),
        "design/assets/templates/shared/title-ribbon.png": (85, 145, 770, 310),
        "design/assets/templates/shared/stepper.png": (40, 390, 812, 510),
        "design/assets/templates/character-creation/name-field.png": (40, 535, 812, 735),
        "design/assets/templates/character-creation/stat-plaque.png": (30, 750, 822, 1185),
        "design/assets/templates/character-creation/action-ribbon.png": (45, 1205, 808, 1375),
        "design/assets/templates/character-creation/illustration-frame.png": (90, 1370, 765, 1600),
        "design/assets/templates/character-creation/continue-ribbon.png": (110, 1600, 745, 1785),
        "design/assets/templates/shared/bottom-ornament.png": (0, 1745, 852, 1846),
    },
    DISCIPLINES: {
        "design/assets/templates/disciplines/discipline-tile.png": (28, 620, 425, 760),
        "design/assets/templates/disciplines/discipline-tile-selected.png": (425, 620, 825, 760),
        "design/assets/templates/disciplines/selection-counter.png": (170, 525, 680, 620),
        "design/assets/templates/disciplines/selected-summary.png": (32, 1450, 820, 1630),
    },
    EQUIPMENT: {
        "design/assets/templates/equipment/equipment-module.png": (30, 520, 820, 690),
        "design/assets/templates/equipment/item-icon-slot.png": (40, 540, 300, 670),
        "design/assets/templates/equipment/random-equipment-ribbon.png": (40, 1260, 812, 1410),
        "design/assets/templates/equipment/equipment-summary.png": (150, 1410, 700, 1600),
    },
    MODE: {
        "design/assets/templates/mode/mode-option-standard.png": (30, 530, 820, 900),
        "design/assets/templates/mode/mode-option-hard.png": (30, 920, 820, 1290),
        "design/assets/templates/mode/character-summary.png": (30, 1320, 820, 1540),
        "design/assets/templates/mode/begin-adventure-ribbon.png": (100, 1530, 760, 1740),
    },
    ADVENTURE: {
        "design/assets/templates/adventure/story-frame.png": (65, 560, 850, 1070),
        "design/assets/templates/adventure/choice-ribbon.png": (150, 1080, 875, 1235),
        "design/assets/templates/adventure/bottom-navigation.png": (25, 1290, 1000, 1536),
    },
    COMBAT: {
        "design/assets/templates/combat/combatant-plate.png": (95, 155, 930, 455),
        "design/assets/templates/combat/combat-ratio-panel.png": (205, 460, 820, 650),
        "design/assets/templates/combat/stat-ribbon.png": (75, 710, 950, 910),
        "design/assets/templates/combat/roll-ribbon.png": (130, 1110, 900, 1320),
        "design/assets/templates/combat/evade-ribbon.png": (260, 1320, 760, 1435),
    },
    ACTION_CHART: {
        "design/assets/templates/action-chart/character-frame.png": (235, 150, 705, 520),
        "design/assets/templates/action-chart/equipment-section.png": (65, 480, 875, 1070),
        "design/assets/templates/action-chart/resource-section.png": (60, 1080, 875, 1390),
        "design/assets/templates/action-chart/tab-navigation.png": (0, 1370, 941, 1672),
    },
    RANDOM: {
        "design/assets/templates/random/random-table-scroll.png": (150, 140, 880, 560),
        "design/assets/templates/random/roll-token.png": (240, 450, 800, 900),
        "design/assets/templates/random/result-plaque.png": (120, 860, 900, 1080),
        "design/assets/templates/random/roll-actions.png": (100, 1070, 930, 1470),
    },
}


def main() -> None:
    for source, crops in TEMPLATES.items():
        for relative_destination, box in crops.items():
            crop(source, ROOT / relative_destination, box)
    print(f"Exported {sum(len(items) for items in TEMPLATES.values())} PNG templates.")


if __name__ == "__main__":
    main()
