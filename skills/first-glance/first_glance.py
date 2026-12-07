"""Compatibility entry point for the shared First Glance tool."""
from pathlib import Path
import runpy
import sys

tool = Path(__file__).resolve().parents[2] / "tools" / "first-glance"
sys.path.insert(0, str(tool))
runpy.run_path(str(tool / "first_glance.py"), run_name="__main__")
