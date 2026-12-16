"""Run the icon utility on private copies of real and transparent artwork."""
import io
import json
import runpy
import shutil
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

import coverage
from PIL import Image

SOURCE = Path(__file__).resolve().parents[2] / "blocker"
SCRIPT = "scripts/recolor-icon.py"


class Artwork(unittest.TestCase):
    def test_icons(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "scripts").mkdir()
            (root / "icons").mkdir()
            shutil.copy(SOURCE / SCRIPT, root / SCRIPT)
            png = root / "scripts/stop-hand-source.png"
            shutil.copy(SOURCE / "scripts" / png.name, png)
            cov = coverage.Coverage(branch=True, data_file=None, include=[str(root / SCRIPT)])
            for blank in (False, True):
                if blank:
                    Image.new("RGBA", (10, 10), "white").save(png)
                with cov.collect(), redirect_stdout(io.StringIO()) as out:
                    runpy.run_path(str(root / SCRIPT))
                self.assertIn("wrote icons", out.getvalue())
                for size in [16, 32, 48, 128, 512]:
                    with Image.open(root / f"icons/icon{size}.png") as icon:
                        self.assertEqual(icon.size, (size, size))
                        self.assertEqual(icon.getpixel((0, 0))[3], 0)
                        if blank:
                            self.assertIsNone(icon.getbbox())
                        else:
                            with Image.open(SOURCE / "icons" / f"icon{size}.png") as expected:
                                self.assertEqual(icon.tobytes(), expected.convert("RGBA").tobytes())
            report = root / "coverage.json"
            cov.json_report(outfile=str(report))
            totals = json.loads(report.read_text())["totals"]
            print("Python", totals["covered_lines"], "of", totals["num_statements"], "statements,",
                  totals["covered_branches"], "of", totals["num_branches"], "branches")
            self.assertEqual(totals["percent_covered"], 100)


if __name__ == "__main__":
    unittest.main()
