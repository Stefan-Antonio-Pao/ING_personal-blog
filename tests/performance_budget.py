"""Check page budgets against dependency graphs, not just individual file sizes."""
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/check-performance-budget.mjs'

class PerformanceBudgetTests(unittest.TestCase):
    def run_fixture(self, script, styles=False):
        with TemporaryDirectory(prefix='archive-budget-') as directory:
            root = Path(directory)
            assets = root / 'dist/_astro'
            assets.mkdir(parents=True)
            (assets / 'entry.js').write_text(script + '\n//' + 'a' * 40000)
            (assets / 'shared.js').write_text('//' + 'b' * 40000)
            links = ''
            if styles:
                for name in ('one', 'two'):
                    (assets / f'{name}.css').write_text('/*' + 'x' * 66000 + '*/')
                    links += f'<link rel="stylesheet" href="/_astro/{name}.css">'
            (root / 'dist/index.html').write_text(links + '<script type="module" src="/_astro/entry.js"></script>')
            return subprocess.run(['node', str(SCRIPT)], cwd=root, capture_output=True, text=True)

    def test_static_imports_count_toward_the_page(self):
        result = self.run_fixture('import "./shared.js";')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('exceeds page js budget', result.stderr)
        self.assertNotIn('exceeds JS file budget', result.stderr)

    def test_dynamic_imports_are_not_initial_work(self):
        result = self.run_fixture('const later = () => import("./shared.js");')
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_multiple_stylesheets_are_summed(self):
        result = self.run_fixture('', styles=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('exceeds page css budget', result.stderr)
        self.assertNotIn('exceeds CSS file budget', result.stderr)

if __name__ == '__main__':
    unittest.main()
