import json
import re
import unittest
from pathlib import Path

COMPONENT = Path(__file__).parents[1] / "custom_components" / "trimlight_local"


class PageVersionTest(unittest.TestCase):
    def test_the_page_names_the_manifest_version(self) -> None:
        manifest = json.loads((COMPONENT / "manifest.json").read_text(encoding="utf-8"))["version"]
        page = re.search(r'^const PAGE_VERSION = "([^"]+)";$', (COMPONENT / "frontend" / "trimlight-panel.js").read_text(encoding="utf-8"), re.M)
        self.assertIsNotNone(page)
        self.assertEqual(page.group(1), manifest)


if __name__ == "__main__":
    unittest.main()
