import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from item_rules import item_location
from normalize_adventure import normalize_adventure, normalize_item_acquisitions, normalize_node
from parse_sourcebook import event_to_effect, parse_section


class ItemAcquisitionParsingTests(unittest.TestCase):
    def test_explicit_acquisitions_become_automatic_inventory_effects(self) -> None:
        source = """<html><body>
          <div class="maintext table-responsive">
            <h3>1</h3>
            <p>You receive a short sword, two Meals, and 12 Gold Crowns.</p>
            <p>You get a Healing Potion.</p>
            <p>You stole a helmet.</p>
            <p>You have been given an axe.</p>
            <p>If you get an axe, keep it safe.</p>
            <p>You may take a sword, but do not take it now.</p>
            <p>You receive no meal.</p>
          </div>
        </body></html>"""

        with tempfile.TemporaryDirectory() as temp_dir:
            section_path = Path(temp_dir) / "sect1.htm"
            section_path.write_text(source, encoding="utf-8")
            draft_node = parse_section(section_path)

        self.assertEqual(
            draft_node["itemAcquisitions"],
            [
                {"itemId": "short-sword", "quantity": 1},
                {"itemId": "meal", "quantity": 2},
                {"itemId": "gold-crowns", "quantity": 12},
                {"itemId": "healing-potion", "quantity": 1},
                {"itemId": "helmet", "quantity": 1},
                {"itemId": "axe", "quantity": 1},
            ],
        )

        normalized = normalize_node("section-1", draft_node)
        self.assertEqual(
            normalized["effects"],
            [
                {
                    "type": "addItem",
                    "itemId": "short-sword",
                    "quantity": 1,
                    "location": "weapons",
                },
                {
                    "type": "addItem",
                    "itemId": "meal",
                    "quantity": 2,
                    "location": "backpack",
                },
                {
                    "type": "addItem",
                    "itemId": "gold-crowns",
                    "quantity": 12,
                    "location": "beltPouch",
                },
                {
                    "type": "addItem",
                    "itemId": "healing-potion",
                    "quantity": 1,
                    "location": "backpack",
                },
                {
                    "type": "addItem",
                    "itemId": "helmet",
                    "quantity": 1,
                    "location": "head",
                },
                {
                    "type": "addItem",
                    "itemId": "axe",
                    "quantity": 1,
                    "location": "weapons",
                },
            ],
        )

    def test_normalizes_interaction_display_text_and_preserves_audit_data(self) -> None:
        item_events = [
            {"type": "addItem", "itemId": "sword", "sourceText": "Synthetic evidence."}
        ]
        interaction = {
            "id": "item-interaction-1",
            "type": "itemChoice",
            "prompt": "Choose a sword [link:sect141.htm]",
            "selectionMode": "single",
            "options": [
                {
                    "id": "take-sword",
                    "label": "Take the sword [link:sect142.htm]",
                    "effects": [
                        {
                            "type": "addItem",
                            "itemId": "sword",
                            "quantity": 1,
                            "location": "weapons",
                        }
                    ],
                }
            ],
            "reviewRequired": True,
            "sourceText": "Synthetic source evidence.",
        }
        node = normalize_node(
            "section-2",
            {
                "id": "section-2",
                "sourceReference": "2",
                "text": ["A synthetic passage."],
                "choices": [],
                "effects": [],
                "itemEvents": item_events,
                "interactions": [interaction],
                "reviewFlags": ["manual-review"],
                "illustrations": [],
            },
        )

        self.assertEqual(node["itemEvents"], item_events)
        self.assertEqual(node["reviewFlags"], ["manual-review"])
        self.assertEqual(node["interactions"][0]["prompt"], "Choose a sword")
        self.assertEqual(
            node["interactions"][0]["options"][0]["label"], "Take the sword"
        )
        self.assertEqual(
            node["interactions"][0]["sourceText"], "Synthetic source evidence."
        )

    def test_action_verbs_and_action_chart_pronouns_become_location_aware_effects(self) -> None:
        source = """<html><body>
          <div class="maintext table-responsive">
            <h3>1</h3>
            <p>You place a Crystal Star Pendant beside you.</p>
            <p>You slip a Torch into your backpack.</p>
            <p>You wear a Helmet.</p>
            <p>You put a Tinderbox into your Backpack.</p>
            <p>You discover a Dagger.</p>
            <p>You find a Message. Mark this on your Action Chart.</p>
            <p>You find a Torch. Mark it on your Action Chart.</p>
            <p>You find two Meals. Mark them on your Action Chart.</p>
          </div>
        </body></html>"""

        with tempfile.TemporaryDirectory() as temp_dir:
            section_path = Path(temp_dir) / "sect1.htm"
            section_path.write_text(source, encoding="utf-8")
            draft_node = parse_section(section_path)

        actual = [
            (effect["itemId"], effect["location"], effect.get("quantity", 1), effect.get("actionChart"))
            for effect in draft_node["effects"]
        ]
        self.assertEqual(
            actual,
            [
                ("crystal-star-pendant", "specialItems", 1, None),
                ("torch", "backpack", 1, None),
                ("helmet", "head", 1, None),
                ("tinderbox", "backpack", 1, None),
                ("dagger", "weapons", 1, None),
                ("message", "specialItems", 1, True),
                ("torch", "backpack", 1, True),
                ("meal", "backpack", 2, True),
            ],
        )

    def test_optional_meal_and_random_backpack_loss_create_interactions(self) -> None:
        source = """<html><body>
          <div class="maintext table-responsive">
            <h3>1</h3>
            <p>You scrape together one Meal. You may mark this on your Action Chart.</p>
            <p>In the crush, one item is stolen from your Backpack.</p>
          </div>
        </body></html>"""

        with tempfile.TemporaryDirectory() as temp_dir:
            section_path = Path(temp_dir) / "sect1.htm"
            section_path.write_text(source, encoding="utf-8")
            draft_node = parse_section(section_path)

        meal_interaction, lost_item_interaction = draft_node["interactions"]
        self.assertEqual(meal_interaction["type"], "itemChoice")
        self.assertEqual(
            [option["id"] for option in meal_interaction["options"]],
            ["take-meal", "leave-items"],
        )
        self.assertTrue(meal_interaction["options"][0]["effects"][0]["actionChart"])
        self.assertEqual(lost_item_interaction["type"], "itemSelection")
        self.assertEqual(lost_item_interaction["source"], "backpack")

    def test_meal_consumption_requires_an_action_by_the_player(self) -> None:
        source = """<html><body>
          <div class="maintext table-responsive">
            <h3>1</h3>
            <p>A half-eaten Meal remains on the table.</p>
            <p>You are hungry and must now eat a Meal.</p>
          </div>
        </body></html>"""

        with tempfile.TemporaryDirectory() as temp_dir:
            section_path = Path(temp_dir) / "sect1.htm"
            section_path.write_text(source, encoding="utf-8")
            draft_node = parse_section(section_path)

        self.assertEqual(
            [
                (effect["type"], effect["itemId"])
                for effect in draft_node["effects"]
            ],
            [("consumeMeal", "meal")],
        )

    def test_explicit_item_loss_and_healing_potion_use_become_effects(self) -> None:
        source = """<html><body>
          <div class="maintext table-responsive">
            <h3>1</h3>
            <p>You lose a Dagger.</p>
            <p>You drink a Healing Potion.</p>
          </div>
        </body></html>"""

        with tempfile.TemporaryDirectory() as temp_dir:
            section_path = Path(temp_dir) / "sect1.htm"
            section_path.write_text(source, encoding="utf-8")
            draft_node = parse_section(section_path)

        self.assertEqual(
            draft_node["effects"],
            [
                {
                    "type": "removeItem",
                    "itemId": "dagger",
                    "quantity": 1,
                    "location": "weapons",
                },
                {
                    "type": "consumePotion",
                    "itemId": "healing-potion",
                    "quantity": 1,
                },
            ],
        )

    def test_shared_location_rules_and_action_chart_metadata_survive_normalization(self) -> None:
        expected = {
            "helmet": "head",
            "chainmail-waistcoat": "body",
            "spear": "weapons",
            "gold-crowns": "beltPouch",
            "meal": "backpack",
            "torch": "backpack",
            "tinderbox": "backpack",
            "healing-potion": "backpack",
            "crystal-star-pendant": "specialItems",
            "message": "specialItems",
            "map-of-sommerlund": "specialItems",
            "tomb-guardian-gems": "specialItems",
        }
        self.assertEqual(
            {item_id: item_location(item_id) for item_id in expected},
            expected,
        )
        self.assertEqual(
            normalize_item_acquisitions([
                {"itemId": "crystal-star-pendant", "quantity": 1, "actionChart": True}
            ]),
            [{
                "type": "addItem",
                "itemId": "crystal-star-pendant",
                "quantity": 1,
                "location": "specialItems",
                "actionChart": True,
            }],
        )
        effect = event_to_effect({
            "type": "addItem",
            "itemId": "crystal-star-pendant",
            "quantity": 1,
            "actionChart": True,
            "reviewRequired": False,
            "sourceText": "Audit evidence",
        })
        self.assertEqual(effect["actionChart"], True)
        self.assertNotIn("sourceText", effect)

        normalized = normalize_node(
            "section-349",
            {
                "sourceReference": "349",
                "text": ["You receive a Crystal Star Pendant."],
                "choices": [],
                "effects": [effect],
                "itemAcquisitions": [{"itemId": "sword", "quantity": 1}],
                "illustrations": [],
            },
        )
        self.assertEqual(
            normalized["effects"],
            [
                effect,
                {
                    "type": "addItem",
                    "itemId": "sword",
                    "quantity": 1,
                    "location": "weapons",
                },
            ],
        )

    def test_normalizes_real_source_nodes_when_local_sourcebook_is_available(self) -> None:
        source_dir = (
            Path(__file__).resolve().parents[2]
            / "sourceBook/flightfromthedark/lw/01fftd"
        )
        if not source_dir.is_dir():
            self.skipTest("Local sourcebook is not present in this checkout.")

        from parse_sourcebook import parse_book

        semantic = normalize_adventure(parse_book(source_dir))
        nodes = semantic["nodes"]
        pendant = nodes["section-349"]["effects"]
        self.assertEqual(len(pendant), 1)
        self.assertEqual(
            pendant[0],
            {
                "type": "addItem",
                "itemId": "crystal-star-pendant",
                "quantity": 1,
                "location": "specialItems",
                "actionChart": True,
            },
        )

        optional_meal = nodes["section-199"]["interactions"][0]
        self.assertEqual(optional_meal["type"], "itemChoice")
        self.assertEqual(
            optional_meal["options"][0]["effects"],
            [{
                "type": "addItem",
                "itemId": "meal",
                "location": "backpack",
                "quantity": 1,
                "actionChart": True,
            }],
        )

        stolen_item = nodes["section-144"]["interactions"][0]
        self.assertEqual(stolen_item["type"], "itemSelection")
        self.assertEqual(stolen_item["source"], "backpack")

        section_291 = nodes["section-291"]["interactions"][0]
        self.assertTrue(
            next(
                effect
                for option in section_291["options"]
                for effect in option["effects"]
                if effect.get("itemId") == "gold-crowns"
            )["actionChart"]
        )
        self.assertEqual(
            {effect.get("itemId") for option in section_291["options"] for effect in option["effects"]},
            {"gold-crowns", "dagger", "spear"},
        )
        section_319 = nodes["section-319"]["interactions"][0]
        gold_and_dagger = section_319["options"][0]["effects"]
        self.assertEqual(
            {(effect.get("itemId"), effect.get("quantity"), effect.get("location")) for effect in gold_and_dagger},
            {("gold-crowns", 20, "beltPouch"), ("dagger", 1, "weapons")},
        )

        section_347 = nodes["section-347"]["interactions"][0]
        found_items = {
            effect.get("itemId")
            for option in section_347["options"]
            for effect in option["effects"]
        }
        self.assertEqual(found_items, {"short-sword", "tinderbox", "torch"})
        self.assertTrue(
            all(
                effect.get("actionChart") is True
                for option in section_347["options"]
                for effect in option["effects"]
            )
        )


if __name__ == "__main__":
    unittest.main()
