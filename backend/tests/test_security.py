from pathlib import Path
import re


FRONTEND_ROOT = Path(__file__).resolve().parents[2]
FRONTEND_FILES = ["index.html", "style.css", "script.js", "config.js"]


def test_no_exposed_api_keys_or_cricapi_in_frontend():
    forbidden_patterns = [
        r"5ebd5062-faaa-4357-a040-a991550ff58b",
        r"api\.cricapi\.com",
        r"oc_live_[A-Za-z0-9_]+",
        r"CRICKET_API_KEY",
    ]
    for fname in FRONTEND_FILES:
        content = (FRONTEND_ROOT / fname).read_text(encoding="utf-8")
        for pat in forbidden_patterns:
            assert not re.search(pat, content), f"Found forbidden secret/pattern {pat} in {fname}"
