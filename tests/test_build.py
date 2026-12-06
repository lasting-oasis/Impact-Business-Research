"""The page as assembled from data.py, shell.html and hero.js."""
import json
import pathlib
import re
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT / "tests"))

import build as B  # noqa: E402
import data as D  # noqa: E402
from dom import parse  # noqa: E402

# Names of the private working repository and its brief, spelled so this file does not contain them.
PRIVATE = ["ibn-" + "development", "hand" + "off"]
SECTIONS = ["top", "layers", "paths", "certify", "log"]


def seen(doc):
    """Everything a visitor can read, top to bottom."""
    return " ".join(doc.tagged(part)[0].text() for part in ("header", "main", "footer"))


class Document(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = B.render()
        cls.doc = parse(cls.page)

    def test_no_placeholder_is_left(self):
        self.assertNotIn("{{", self.page)

    def test_is_one_english_page_with_one_main_heading(self):
        self.assertTrue(self.page.startswith('<!DOCTYPE html>\n<html lang="en">'))
        self.assertEqual(len(self.doc.tagged("h1")), 1)
        self.assertIn("<title>Impact Business Research</title>", self.page)

    def test_sections_come_in_order(self):
        found = [n.attrs["id"] for n in self.doc.tagged("section")]
        self.assertEqual(found, SECTIONS)

    def test_every_in_page_link_has_a_target(self):
        for a in self.doc.tagged("a"):
            href = a.attrs.get("href", "")
            if href.startswith("#"):
                self.assertIsNotNone(self.doc.by_id(href[1:]), href)

    def test_says_it_is_a_preview(self):
        self.assertIn(D.PREVIEW_TAG, self.doc.tagged("main")[0].text())

    def test_hero_is_labelled_an_illustration(self):
        label = self.doc.by_id("illus")
        self.assertEqual(label.text().strip(), "Illustration, not real data")
        self.assertEqual(label.parent.attrs.get("role"), "group")
        self.assertIn(self.doc.by_id("scene"), label.parent.parent.children)

    def test_no_price_or_percentage_is_shown(self):
        text = seen(self.doc)
        self.assertNotIn("$", text)
        self.assertIsNone(re.search(r"\d\s*%", text))

    def test_only_the_approved_contact_is_shown(self):
        self.assertEqual(D.CONTACT, {"phone": "", "email": "impactbusinessresearch07@gmail.com"})
        self.assertEqual(re.findall(r'href="(mailto:[^"]*)"', self.page), ["mailto:impactbusinessresearch07@gmail.com"])
        self.assertNotIn("tel:", self.page)
        self.assertNotIn(D.CONTACT_PENDING, self.page)

    def test_without_contact_details_the_footer_says_they_are_pending(self):
        saved = dict(D.CONTACT)
        try:
            D.CONTACT.update(phone="", email="")
            page = B.render()
        finally:
            D.CONTACT.update(saved)
        self.assertIn(D.CONTACT_PENDING, parse(page).by_id("contact").text())
        self.assertNotIn("mailto:", page)

    def test_no_site_address_is_set(self):
        self.assertEqual(D.SITE_URL, "")
        self.assertNotIn('rel="canonical"', self.page)

    def test_sister_sites_are_linked(self):
        hrefs = [a.attrs.get("href") for a in self.doc.tagged("a")]
        self.assertIn(D.SOLUTIONS_URL, hrefs)
        self.assertIn(D.NETWORK_URL, hrefs)

    def test_uses_the_family_font_and_three_js(self):
        self.assertIn("Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,200..800", self.page)
        self.assertIn(B.THREE_URL, self.page)

    def test_hero_script_respects_reduced_motion(self):
        self.assertIn("prefers-reduced-motion: reduce", (ROOT / "src" / "hero.js").read_text())

    def test_hero_data_cannot_end_its_script(self):
        blob = self.doc.by_id("hero-data").text()
        self.assertNotIn("</", blob)
        data = json.loads(blob)
        self.assertEqual(len(data["stages"]), 4)

    def test_one_button_per_stage(self):
        buttons = self.doc.classed("stage-btn")
        self.assertEqual([b.text() for b in buttons], [s["label"] for s in D.STAGES])
        pressed = [b for b in buttons if b.attrs["aria-pressed"] == "true"]
        self.assertEqual(len(pressed), 1)

    def test_does_not_point_at_private_documents(self):
        for path in [ROOT / "README.md", ROOT / "CLAUDE.md", *sorted((ROOT / "src").glob("*")), *sorted((ROOT / "tests").glob("*.py"))]:
            if path.is_file():
                words = path.read_text(encoding="utf-8").lower()
                for name in PRIVATE:
                    self.assertNotIn(name, words, path)


class Stages(unittest.TestCase):
    def test_four_stages_over_five_inputs(self):
        self.assertEqual(len(D.INPUTS), 5)
        self.assertEqual(len(D.STAGES), 4)
        for s in D.STAGES:
            self.assertEqual(len(s["x"]), 5)

    def test_only_the_informal_stage_lacks_records_and_fizzles(self):
        recorded = [sum(v is not None for v in s["x"]) for s in D.STAGES]
        self.assertEqual(recorded, [2, 5, 5, 5])
        self.assertEqual([s["waves"] for s in D.STAGES][0], 0)
        self.assertTrue(all(s["waves"] > 0 for s in D.STAGES[1:]))

    def test_each_stage_sends_more_waves_than_the_last(self):
        waves = [s["waves"] for s in D.STAGES]
        self.assertEqual(waves, sorted(waves))


class Built(unittest.TestCase):
    def test_index_is_up_to_date(self):
        built = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertEqual(built, B.render(), "index.html is older than its sources: run python3 -I src/build.py .")


if __name__ == "__main__":
    unittest.main()
