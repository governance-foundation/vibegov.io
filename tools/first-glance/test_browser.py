"""Browser acceptance for the portable synthetic review."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

from first_glance import validators

def exercise(browser, origin):
    context = browser.new_context(viewport={"width": 1440, "height": 880}, accept_downloads=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(origin + "/dashboard.html")
    expect(page.get_by_role("heading", name="Review dashboard")).to_be_visible()
    expect(page.get_by_role("link", name="Export Feedback", exact=True)).to_be_visible()
    page.get_by_role("link", name="Open Canvas", exact=True).click()
    expect(page.get_by_role("navigation", name="Source pages").get_by_text("Primary · 1")).to_be_visible()
    page.wait_for_function("Array.from(document.images).length === 3 && Array.from(document.images).every(i => i.naturalWidth)")
    page.locator(".region[data-section=directory-results]").first.click()
    expect(page.locator(".region[aria-current=true]")).to_have_count(3)
    page.get_by_role("link", name="Trail feed reference", exact=True).click()
    expect(page.get_by_role("heading", name="Trail feed reference", exact=True)).to_be_visible()
    page.get_by_role("link", name="Back to Section 2").click()
    page.get_by_role("link", name="Linked tiles", exact=True).click()
    page.get_by_role("link", name="Open in Component Catalog").click()
    expect(page.get_by_role("link", name="Open exact source occurrence")).to_have_count(2)
    expect(page.locator(".crop img").first).to_be_visible()
    page.get_by_label("Evidence viewport").select_option("tablet")
    expect(page.get_by_text("No focused capture for this occurrence at tablet.")).to_be_visible()
    page.get_by_role("link", name="Support secondary labels in tile lists", exact=True).first.click()
    expect(page.get_by_role("heading", name="Support secondary labels in tile lists")).to_be_visible()
    expect(page.get_by_role("heading", name="Downstream work")).to_be_visible()
    page.get_by_role("link", name="Give Feedback", exact=True).click()
    page.get_by_label("Comment", exact=True).fill("Retain the label on narrow layouts.")
    page.get_by_label("Quote", exact=True).fill("Support secondary labels in tile lists")
    page.get_by_role("button", name="Save feedback").click()
    expect(page.get_by_text("Feedback saved in this browser.")).to_be_visible()
    page.reload()
    expect(page.get_by_text("Retain the label on narrow layouts.")).to_be_visible()
    with page.expect_download() as download:
        page.get_by_role("button", name="Export feedback JSON").click()
    payload = json.loads(download.value.path().read_text(encoding="utf-8"))
    validators()["feedback"].validate(payload)
    context.close()

    with TemporaryDirectory() as scratch:
        export = Path(scratch) / "feedback.json"
        export.write_text(json.dumps(payload), encoding="utf-8")
        fresh = browser.new_context(viewport={"width": 390, "height": 800})
        page = fresh.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(origin + "/feedback.html")
        page.get_by_label("Import feedback JSON").set_input_files(export)
        expect(page.get_by_text("1 entries after import.")).to_be_visible()
        page.get_by_role("link", name="Open review item: Support secondary labels in tile lists").click()
        expect(page.get_by_role("heading", name="Support secondary labels in tile lists")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
        payload["entries"][0]["comment"] = "A conflicting revision"
        export.write_text(json.dumps(payload), encoding="utf-8")
        page.goto(origin + "/feedback.html")
        page.get_by_label("Import feedback JSON").set_input_files(export)
        expect(page.get_by_role("alert")).to_contain_text("Conflicting versions")
        expect(page.get_by_text("Retain the label on narrow layouts.")).to_be_visible()
        fresh.close()
    assert not errors, errors

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundle", type=Path)
    parser.add_argument("--channel", help="Installed Chromium channel, if using it instead of Playwright Chromium")
    args = parser.parse_args()
    directory = args.bundle.resolve(strict=True)
    if not (directory / "data.js").is_file():
        parser.error("Supply the generated review directory.")

    class QuietHandler(SimpleHTTPRequestHandler):
        def log_message(self, *_args):
            pass

    handler = partial(QuietHandler, directory=str(directory))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(headless=True, channel=args.channel)
                exercise(browser, f"http://127.0.0.1:{server.server_port}")
                page = browser.new_page()
                page.goto((directory / "dashboard.html").as_uri())
                expect(page.get_by_role("heading", name="Review dashboard")).to_be_visible()
                page.goto((directory / "index.html").as_uri())
                page.wait_for_function("Array.from(document.images).length === 3 && Array.from(document.images).every(i => i.naturalWidth)")
                browser.close()
        finally:
            server.shutdown()
            worker.join()
    print("Verified offline dashboard, Canvas, Catalog, Build Plan and feedback round trip.")

if __name__ == "__main__":
    main()
