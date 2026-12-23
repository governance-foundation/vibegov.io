"""Browser acceptance for the portable synthetic review."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
from threading import Thread
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

from first_glance import validators

def expect_captures(page):
    images = page.locator(".shot img")
    expect(images).to_have_count(3)
    for image in images.all():
        expect(image).to_have_js_property("complete", True)
        assert image.evaluate("(image) => image.naturalWidth") > 0

def exercise(browser, origin):
    context = browser.new_context(viewport={"width": 1440, "height": 880}, accept_downloads=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(origin + "/dashboard.html")
    expect(page.get_by_role("heading", name="Review dashboard")).to_be_visible()
    expect(page.get_by_role("link", name="Feedback Console", exact=True)).to_be_visible()
    feedback_tab = context.new_page()
    feedback_tab.goto(origin + "/feedback.html")
    expect(feedback_tab.get_by_text("No saved feedback yet.", exact=False)).to_be_visible()
    page.get_by_role("link", name="Open Canvas", exact=True).click()
    source_pages = page.get_by_role("navigation", name="Source pages")
    expect(source_pages.get_by_text("Primary · 1")).to_be_visible()
    expect(source_pages.locator(".page-list-number")).to_have_text(["1", "2"])
    expect(source_pages.locator(".page-list-alternate [data-page]")).to_have_attribute("data-page", "safety")
    page.get_by_role("link", name="Stay safe outdoors", exact=False).click()
    expect(source_pages.locator('[data-page="safety"]')).to_have_attribute("aria-current", "page")
    expect(page.get_by_text("The fixture has no tablet capture for this route.", exact=True)).to_be_visible()
    page.get_by_role("link", name="Find a trail", exact=False).click()
    expect_captures(page)
    expect(page.get_by_role("heading", name="Capture evidence", exact=True)).to_have_count(0)
    fit = page.locator("output").inner_text()
    page.get_by_role("button", name="Zoom in").click()
    assert int(page.locator("output").inner_text().rstrip("%")) > int(fit.rstrip("%"))
    page.get_by_role("button", name="Zoom out").click()
    page.get_by_role("button", name="Fit", exact=True).click()
    expect(page.locator("output")).to_have_text(fit)
    page.get_by_label("Labels", exact=True).uncheck()
    expect(page.locator(".region span").first).not_to_be_visible()
    page.get_by_label("Labels", exact=True).check()
    page.get_by_label("Shared chrome").uncheck()
    expect(page.locator(".region.chrome").first).not_to_be_visible()
    page.get_by_label("Shared chrome").check()
    global_sections = page.get_by_role("navigation", name="Global Sections")
    expect(global_sections.get_by_role("link", name="Header", exact=True)).to_be_visible()
    global_sections.get_by_role("link", name="Footer", exact=True).click()
    expect(page.get_by_role("heading", name="Footer", exact=True)).to_be_visible()
    expect(page.locator(".region.chrome[aria-current=true]")).to_have_count(3)
    expect(page.get_by_role("link", name="Stay safe outdoors · Footer", exact=True)).to_be_visible()
    page.get_by_role("link", name="Footer note", exact=True).click()
    expect(page.get_by_role("heading", name="Footer note", exact=True)).to_be_visible()
    page.get_by_role("link", name="Back to Footer", exact=True).click()
    page.get_by_role("button", name="Give Feedback", exact=True).click()
    global_feedback = page.get_by_role("dialog", name="Give Feedback")
    expect(global_feedback.get_by_label("Subject")).to_have_value("Find a trail · Global · Footer")
    global_feedback.get_by_label("Comment", exact=True).fill("Keep the footer note.")
    global_feedback.get_by_role("button", name="Save feedback").click()
    expect(global_feedback.get_by_text("Feedback saved in this browser.")).to_be_visible()
    global_feedback.get_by_role("button", name="Close feedback").click()
    expect(page.get_by_role("heading", name="Footer", exact=True)).to_be_visible()
    global_sections.get_by_role("link", name="Header", exact=True).click()
    expect(page.get_by_role("link", name="Site name", exact=True)).to_be_visible()
    page.get_by_role("button", name="Give Feedback", exact=True).click()
    expect(global_feedback.get_by_label("Subject")).to_have_value("Find a trail · Global · Header")
    global_feedback.get_by_label("Comment", exact=True).fill("Keep the shared title.")
    global_feedback.get_by_role("button", name="Save feedback").click()
    expect(global_feedback.get_by_text("Feedback saved in this browser.")).to_be_visible()
    global_feedback.get_by_role("button", name="Close feedback").click()
    page.get_by_role("link", name="Page overview", exact=True).click()
    expect(page.get_by_role("heading", name="Find a trail", exact=True)).to_be_visible()
    assert page.locator(".region").evaluate_all(
        """regions => regions.length > 0 && regions.every(region =>
            region.style.left === '0%' && region.style.width === '100%')"""
    )
    trigger = page.get_by_role("button", name="Give Feedback", exact=True)
    trigger.focus()
    page.keyboard.press("Enter")
    modal = page.get_by_role("dialog", name="Give Feedback")
    expect(modal).to_be_visible()
    expect(modal.get_by_text("Page · Find a trail", exact=True)).to_be_visible()
    expect(modal.get_by_role("img", name="Find a trail at desktop")).to_be_visible()
    modal.get_by_label("Comment", exact=True).fill("Confirm the page title.")
    modal.get_by_role("button", name="Save feedback").click()
    expect(modal.get_by_text("Feedback saved in this browser.")).to_be_visible()
    page.keyboard.press("Escape")
    expect(modal).not_to_be_visible()
    expect(trigger).to_be_focused()
    page.locator(".region[data-section=directory-results]").first.click()
    expect(page.locator(".region[aria-current=true]")).to_have_count(3)
    selected_url = page.url
    page.locator(".inspector h2").evaluate(
        "(heading) => { const range = document.createRange(); range.selectNodeContents(heading); "
        "getSelection().removeAllRanges(); getSelection().addRange(range); }"
    )
    trigger.click()
    expect(modal.get_by_label("Subject")).to_have_value("Find a trail · Section 2 · Trail results")
    expect(modal.get_by_label("Quote", exact=True)).to_have_value("Section 2 · Trail results")
    expect(modal.locator(".feedback-image .crop img")).to_be_visible()
    position = """layout => {
        const [evidence, form] = Array.from(layout.children, node => node.getBoundingClientRect());
        return [evidence.left < form.left, evidence.top < form.top];
    }"""
    assert modal.locator(".feedback-layout").evaluate(position) == [True, False]
    page.set_viewport_size({"width": 390, "height": 750})
    assert modal.locator(".feedback-layout").evaluate(position) == [False, True]
    save = modal.get_by_role("button", name="Save feedback").bounding_box()
    assert save and save["y"] + save["height"] <= 750
    page.set_viewport_size({"width": 1440, "height": 880})
    modal.get_by_label("Comment", exact=True).fill("Retain the label on narrow layouts.")
    modal.get_by_label("Quote", exact=True).fill("Trail results")
    modal.get_by_role("button", name="Save feedback").click()
    expect(modal.get_by_text("Feedback saved in this browser.")).to_be_visible()
    modal.get_by_role("button", name="Close feedback").click()
    assert page.url == selected_url
    expect(trigger).to_be_focused()
    page.get_by_role("link", name="Linked tiles", exact=True).click()
    expect(page.get_by_role("heading", name="Linked tiles", exact=True)).to_be_visible()
    trigger.click()
    expect(modal.get_by_label("Subject")).to_have_value("Find a trail · Section 2 · Trail results · Linked tiles")
    expect(modal.get_by_role("img", name="Linked tiles at desktop")).to_be_visible()
    modal.get_by_label("Comment", exact=True).fill("Check the tile links.")
    modal.get_by_role("button", name="Save feedback").click()
    expect(modal.get_by_text("Feedback saved in this browser.")).to_be_visible()
    modal.get_by_role("button", name="Close feedback").click()
    expect(feedback_tab.get_by_text("5 saved entries", exact=True)).to_be_visible()
    feedback_tab.get_by_role("link", name="Open review item: Find a trail · Section 2 · Trail results · Linked tiles").click()
    expect(feedback_tab.get_by_role("heading", name="Linked tiles", exact=True)).to_be_visible()
    feedback_tab.close()
    page.get_by_role("link", name="Back to Section 2").click()
    page.get_by_role("link", name="Trail feed reference", exact=True).click()
    expect(page.get_by_role("heading", name="Trail feed reference", exact=True)).to_be_visible()
    page.get_by_role("link", name="Back to Section 2").click()
    page.get_by_role("link", name="Linked tiles", exact=True).click()
    page.get_by_role("link", name="Open in Component Catalog").click()
    catalog = page.get_by_role("dialog", name="Linked tiles", exact=True)
    expect(catalog.get_by_role("link", name="Open exact source occurrence")).to_have_count(2)
    expect(catalog.get_by_role("button", name="Close catalog details")).to_be_focused()
    page.keyboard.press("Escape")
    expect(catalog).not_to_be_visible()
    catalog_button = page.get_by_role("button", name="Linked tiles", exact=True)
    card = page.locator(".catalog-cards article").filter(has=catalog_button)
    target_card = page.locator(".catalog-cards article").filter(has=page.get_by_role("button", name="Tile list", exact=True))
    expect(card.get_by_role("img", name="Linked tiles at desktop", exact=True)).to_be_visible()
    expect(target_card.get_by_role("img", name="Linked tiles at desktop", exact=True)).to_be_visible()
    expect(card.locator("figcaption")).to_have_text("Find a trail · desktop · Synthetic fixture")
    assert "component=directory-tiles" in card.get_by_role("link", name="Open Linked tiles in Canvas on Find a trail").get_attribute("href")
    gap_card = page.locator(".catalog-cards article").filter(
        has=page.get_by_role("button", name="Trail feed reference", exact=True))
    expect(gap_card.get_by_text("No measured component crop.", exact=True)).to_be_visible()
    expect(gap_card.get_by_role("img")).to_have_count(0)
    expect(catalog_button).to_be_focused()
    page.get_by_label("Disposition", exact=True).select_option("new")
    expect(catalog_button).to_have_count(0)
    page.get_by_label("Disposition", exact=True).select_option("")
    page.get_by_label("Search", exact=True).fill("stay safe outdoors")
    expect(card.locator("figcaption")).to_have_text("Stay safe outdoors · desktop · Synthetic fixture")
    page.get_by_label("Search", exact=True).fill("linked tiles")
    expect(catalog_button).to_be_visible()
    page.get_by_label("Search", exact=True).clear()
    catalog_button.focus()
    page.keyboard.press("Enter")
    expect(catalog).to_be_visible()
    expect(page.locator(".crop img").first).to_be_visible()
    page.get_by_label("Source variant").select_option("Legacy linked tiles")
    page.get_by_label("Source theme").select_option("Light")
    page.get_by_label("Evidence viewport").select_option("tablet")
    expect(page.get_by_text("No focused capture for this occurrence at tablet.")).to_be_visible()
    page.get_by_role("link", name="Support secondary labels in tile lists", exact=True).first.click()
    plan_dialog = page.get_by_role("dialog", name="Support secondary labels in tile lists", exact=True)
    expect(plan_dialog.get_by_role("heading", name="Downstream work")).to_be_visible()
    plan_dialog.get_by_role("button", name="Close work item").click()
    schedule = page.get_by_role("region", name="Build schedule", exact=True)
    expect(schedule.get_by_text("Wave 2 · Step 2", exact=True)).to_be_visible()
    expect(schedule.locator(".gantt .bar-wrapper")).to_have_count(4)
    expect(schedule.locator(".gantt .arrow path")).to_have_count(4)
    expect(schedule.locator('[data-from="change-tile-label"][data-to="page-safety"]')).to_have_count(1)
    expect(schedule.locator('[data-from="change-difficulty-filter"][data-to="page-safety"]')).to_have_count(0)
    expect(schedule.get_by_role("button", name="Assemble Find a trail · Blocked", exact=True)).to_be_visible()
    gantt_item = schedule.get_by_role("button", name="Support secondary labels in tile lists · Proposed", exact=True)
    gantt_item.click()
    expect(plan_dialog.get_by_role("heading", name="Downstream work")).to_be_visible()
    plan_dialog.get_by_text("Issue draft", exact=True).click()
    expect(plan_dialog.get_by_label("Issue draft text")).to_have_value(
        re.compile(r"Acceptance criteria.*Source references", re.DOTALL))
    plan_dialog.get_by_role("button", name="Give Feedback", exact=True).click()
    expect(modal.get_by_label("Subject")).to_have_value("Support secondary labels in tile lists")
    expect(modal.get_by_text("Related source capture", exact=False)).to_be_visible()
    modal.get_by_label("Comment", exact=True).fill("Confirm one keyboard stop per tile.")
    modal.get_by_role("button", name="Save feedback").click()
    expect(modal.get_by_text("Feedback saved in this browser.")).to_be_visible()
    modal.get_by_role("button", name="Close feedback").click()
    expect(plan_dialog.get_by_role("button", name="Give Feedback", exact=True)).to_be_focused()
    plan_dialog.get_by_role("button", name="Close work item").click()
    expect(plan_dialog).not_to_be_visible()
    expect(gantt_item).to_be_focused()
    schedule.get_by_role("button", name="Assemble Stay safe outdoors · Proposed", exact=True).click()
    page.get_by_role("dialog", name="Assemble Stay safe outdoors").get_by_role(
        "link", name="Support secondary labels in tile lists", exact=True).click()
    expect(plan_dialog).to_be_visible()
    page.keyboard.press("Escape")
    expect(schedule.get_by_role("button", name="Assemble Stay safe outdoors · Proposed", exact=True)).to_be_focused()
    page.get_by_label("Status", exact=True).select_option("Blocked")
    expect(schedule.get_by_text("Wave 2 · Step 2", exact=True)).to_be_visible()
    expect(schedule.locator(".gantt .arrow path")).to_have_count(0)
    expect(page.get_by_role("link", name="Assemble Find a trail", exact=True).first).to_be_visible()
    expect(page.get_by_role("link", name="Assemble Stay safe outdoors", exact=True)).to_have_count(0)
    with page.expect_download() as plan_export:
        page.get_by_role("link", name="Download Build Plan JSON").click()
    validators()["build-plan"].validate(json.loads(plan_export.value.path().read_text(encoding="utf-8")))
    page.get_by_role("link", name="Feedback Console", exact=True).click()
    page.reload()
    expect(page.get_by_role("heading", name="Feedback Console", exact=True)).to_be_visible()
    expect(page.get_by_role("region", name="Saved feedback", exact=True).get_by_role("row")).to_have_count(7)
    expect(page.get_by_text("Retain the label on narrow layouts.")).to_be_visible()
    search = page.get_by_role("searchbox", name="Search feedback")
    search.fill("keyboard stop")
    expect(page.get_by_text("1 of 6 saved entries", exact=True)).to_be_visible()
    page.get_by_role("link", name="Open review item: Support secondary labels in tile lists").click()
    expect(plan_dialog).to_be_visible()
    plan_dialog.get_by_role("button", name="Close work item").click()
    page.get_by_role("link", name="Feedback Console", exact=True).click()
    edit = page.get_by_role("button", name="Edit feedback: Find a trail", exact=True)
    expect(edit.locator("svg[aria-hidden=true]")).to_be_visible()
    expect(edit).to_have_css("width", "44px")
    edit.press("Enter")
    editor = page.get_by_role("dialog", name="Edit feedback")
    expect(editor.get_by_role("img", name="Find a trail at desktop")).to_be_visible()
    assert editor.locator(".feedback-layout").evaluate(position) == [True, False]
    editor.get_by_label("Decision").select_option("approve")
    editor.get_by_role("button", name="Save feedback").click()
    expect(edit).to_be_focused()
    page.get_by_role("button", name="1 Approvals", exact=True).click()
    expect(page.get_by_text("1 of 6 saved entries", exact=True)).to_be_visible()
    page.get_by_role("button", name="6 All feedback", exact=True).click()
    page.get_by_text("Import / export", exact=True).click()
    with page.expect_download() as download:
        page.get_by_role("button", name="Export feedback JSON").click()
    payload = json.loads(download.value.path().read_text(encoding="utf-8"))
    validators()["feedback"].validate(payload)
    assert [entry["context"] for entry in payload["entries"]] == [
        {"kind": "section", "id": "directory-footer", "page": "directory"},
        {"kind": "section", "id": "directory-header", "page": "directory"},
        {"kind": "page", "id": "directory", "page": "directory"},
        {"kind": "section", "id": "directory-results", "page": "directory"},
        {"kind": "source", "id": "directory-tiles"},
        {"kind": "work", "id": "change-tile-label"},
    ]
    context.close()

    with TemporaryDirectory() as scratch:
        export = Path(scratch) / "feedback.json"
        export.write_text(json.dumps(payload), encoding="utf-8")
        fresh = browser.new_context(viewport={"width": 390, "height": 800})
        page = fresh.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(origin + "/feedback.html")
        page.get_by_text("Import / export", exact=True).click()
        page.get_by_label("Import feedback JSON").set_input_files(export)
        expect(page.get_by_text("6 entries after import.")).to_be_visible()
        page.get_by_text("Import / export", exact=True).click()
        page.get_by_role("link", name="Open review item: Find a trail · Global · Footer", exact=True).click()
        expect(page.get_by_role("heading", name="Footer", exact=True)).to_be_visible()
        page.get_by_role("link", name="Feedback Console", exact=True).click()
        page.get_by_role("link", name="Open review item: Find a trail · Section 2 · Trail results", exact=True).click()
        expect(page.get_by_role("heading", name="Section 2 · Trail results")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
        payload["entries"][-1]["comment"] = "A conflicting revision"
        export.write_text(json.dumps(payload), encoding="utf-8")
        page.goto(origin + "/feedback.html")
        page.get_by_text("Import / export", exact=True).click()
        page.get_by_label("Import feedback JSON").set_input_files(export)
        expect(page.get_by_role("alert")).to_contain_text("Conflicting versions")
        expect(page.get_by_text("Retain the label on narrow layouts.")).to_be_visible()
        fresh.close()
    assert not errors, errors


def exercise_catalog_views(browser, origin):
    page = browser.new_page(viewport={"width": 1440, "height": 880})
    page.goto(origin + "/catalog.html")
    views = page.get_by_role("navigation", name="Catalog views")
    component_origin = page.get_by_role("combobox", name="Show components", exact=True)
    expect(views.get_by_role("link", name="Components", exact=True)).to_have_attribute("aria-current", "page")
    expect(component_origin.locator("option")).to_have_text(["All components", "Source site only", "Design system only"])
    expect(page.get_by_role("button", name="Forest green", exact=True)).to_have_count(0)
    expect(page.get_by_role("button", name="Shared header", exact=True)).to_have_count(0)
    component_origin.select_option(label="Source site only")
    expect(page.get_by_role("button", name="Linked tiles", exact=True)).to_be_visible()
    expect(page.get_by_role("button", name="Tile list", exact=True)).to_have_count(0)
    component_origin.select_option(label="Design system only")
    expect(page.get_by_role("button", name="Tile list", exact=True)).to_be_visible()
    expect(page.get_by_role("button", name="Linked tiles", exact=True)).to_have_count(0)

    page.get_by_label("Search", exact=True).fill("tile list")
    views.get_by_role("link", name="Sections", exact=True).click()
    expect(page.get_by_label("Search", exact=True)).to_have_value("")
    expect(component_origin).not_to_be_visible()
    expect(page.get_by_role("combobox", name="Disposition", exact=True)).not_to_be_visible()
    header = page.locator(".catalog-cards article").filter(has=page.get_by_role("button", name="Header", exact=True))
    expect(header.get_by_role("link", name="Site name")).to_be_visible()
    expect(header.get_by_role("link", name="Stay safe outdoors · Header", exact=True)).to_have_attribute(
        "href", "index.html#page=safety&section=safety-header")
    page.get_by_role("button", name="Shared header", exact=True).click()
    section = page.get_by_role("dialog", name="Shared header", exact=True)
    expect(section.locator('a[href="catalog.html#target=site-name"]')).to_have_text("Site name")
    section.get_by_role("button", name="Close catalog details").click()
    expect(views.get_by_role("link", name="Sections", exact=True)).to_have_attribute("aria-current", "page")

    views.get_by_role("link", name="Typography", exact=True).click()
    specimen = page.get_by_text("Find your next trail", exact=True)
    expect(specimen).to_have_css("font-size", "24px")
    expect(specimen).to_have_css("font-weight", "700")
    expect(component_origin).not_to_be_visible()

    page.goto(origin + "/catalog.html#target=forest")
    token = page.get_by_role("dialog", name="Forest green", exact=True)
    expect(token.locator(".token-swatch")).to_have_css("background-color", "rgb(21, 89, 65)")
    expect(token.get_by_text("#155941", exact=True)).to_be_visible()
    expect(token.get_by_role("link", name="Tile list", exact=True)).to_be_visible()
    expect(token.get_by_text("0 of 0", exact=False)).to_have_count(0)
    page.keyboard.press("Escape")
    expect(views.get_by_role("link", name="Tokens", exact=True)).to_have_attribute("aria-current", "page")
    expect(component_origin).not_to_be_visible()
    page.close()


def exercise_design_system(browser, origin):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.goto(origin + "/design-system.html")

    page.wait_for_load_state("domcontentloaded")
    page.wait_for_function("!document.querySelector('[role=status][aria-live]').textContent.includes('Loading')")

    toc = page.locator(".ds-toc")
    expect(toc.locator("a", has_text="Introduction")).to_be_visible()
    expect(toc.locator("a", has_text="Colour")).to_be_visible()

    expect(page.locator("#ds-intro")).to_be_visible()
    expect(page.locator("#ds-intro").get_by_role("heading", name="Design System", level=1)).to_be_visible()
    expect(page.locator("#ds-intro .ds-kicker")).to_have_text("VibeGov · Trail Guide")
    expect(page.locator("#ds-intro .ds-hero-image")).to_have_attribute("src", "vibegov-swiss-poster.jpg")
    expect(page.locator("#ds-capabilities #target-forest .swatch")).to_be_visible()
    expect(page.locator("#ds-capabilities #target-notice")).to_be_visible()

    sidebar = page.get_by_role("complementary", name="Design System sidebar")
    seeds = page.get_by_role("group", name="Colour seeds")
    expect(sidebar.get_by_role("group", name="Colour seeds")).to_be_visible()
    expect(seeds).to_be_visible()
    expect(page.get_by_role("banner").get_by_role("group", name="Colour seeds")).to_have_count(0)
    primary = seeds.get_by_role("textbox", name="Primary seed hex")
    secondary = seeds.get_by_role("textbox", name="Secondary seed hex")
    original = (primary.input_value(), secondary.input_value())
    assert original == ("#006753", "#6E68A8")
    initial_ramp = page.locator(".ds-ramp").first.inner_text()
    primary.fill("#224466")
    primary.press("Tab")
    expect(seeds.get_by_label("Primary seed", exact=True)).to_have_value("#224466")

    toc.locator("a", has_text="Colour").click()
    expect(page.locator("#ds-colour")).to_be_visible()
    expect(page.locator(".ds-ramp .ds-chip")).to_have_count(33)
    expect(page.locator(".ds-ramp").first).not_to_have_text(initial_ramp)

    toc.locator("a", has_text="Typography").click()
    expect(page.locator("#ds-typography")).to_be_visible()
    display_sample = page.locator(".ds-type-sample[data-style='display']")
    expect(display_sample).to_be_visible()
    expect(display_sample).to_have_css("font-family", re.compile("Palatino Linotype"))

    toc.locator("a", has_text="Components").click()
    expect(page.locator("#ds-components")).to_be_visible()
    expect(page.locator("#ds-components").get_by_role("button", name="Primary", exact=True)).to_be_visible()

    theme = page.get_by_role("banner").get_by_role("group", name="Theme")
    expect(page.locator("html")).to_have_attribute("data-theme", "light")
    theme.get_by_role("button", name="Dark", exact=True).click()
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    theme.get_by_role("button", name="Light", exact=True).click()
    expect(page.locator("html")).to_have_attribute("data-theme", "light")

    toc.locator("a", has_text="Export").click()
    expect(page.locator("#ds-export")).to_be_visible()
    expect(page.locator(".ds-export-panel pre").first).to_contain_text("--color-paper")

    page.set_viewport_size({"width": 390, "height": 800})
    expect(page.locator(".ds-toc")).to_be_visible()
    expect(theme.get_by_role("button", name="Dark", exact=True)).to_be_visible()
    secondary.fill("#445566")
    secondary.press("Tab")
    expect(seeds.get_by_label("Secondary seed", exact=True)).to_have_value("#445566")
    seeds.get_by_role("button", name="Reset", exact=True).click()
    expect(primary).to_have_value(original[0])
    expect(secondary).to_have_value(original[1])
    assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
    page.close()


def exercise_theme_toggle(browser, origin):
    """Test theme toggle works across First Glance pages."""
    page = browser.new_page(viewport={"width": 1280, "height": 800})

    page.goto(origin + "/dashboard.html")
    expect(page.locator("html")).to_have_attribute("data-theme", "light")
    page.get_by_role("button", name="Dark", exact=True).click()
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")

    page.goto(origin + "/index.html")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")

    page.get_by_role("button", name="Light", exact=True).click()
    expect(page.locator("html")).to_have_attribute("data-theme", "light")

    page.goto(origin + "/catalog.html")
    expect(page.locator("html")).to_have_attribute("data-theme", "light")

    page.close()


def exercise_assembly_batch(browser, origin):
    page = browser.new_page(viewport={"width": 1280, "height": 800})

    def share_rollout_step(route):
        response = route.fetch()
        payload = json.loads(response.text().removeprefix("window.FIRST_GLANCE = ").rstrip().removesuffix(";"))
        safety = next(item for item in payload["plan"] if item["id"] == "page-safety")
        safety.update(wave=1, step=3, dependsOn=["change-tile-label", "change-difficulty-filter"])
        route.fulfill(response=response, body="window.FIRST_GLANCE = " + json.dumps(payload) + ";")

    page.route("**/data.js", share_rollout_step)
    page.goto(origin + "/build-plan.html")
    schedule = page.get_by_role("region", name="Build schedule")
    batch = schedule.get_by_role("button", name="Assemble 2 pages · 1 blocked")
    expect(schedule.locator('[data-to="batch-1-3"]')).to_have_count(2)
    batch.click()
    detail = page.get_by_role("dialog", name="Assemble 2 pages", exact=True)
    detail.get_by_role("link", name="Assemble Stay safe outdoors", exact=True).click()
    page.get_by_role("link", name="Back to assembly batch").click()
    expect(detail).to_be_visible()
    page.keyboard.press("Escape")
    expect(batch).to_be_focused()
    page.close()


def exercise_offline_gantt(browser, directory):
    context = browser.new_context(offline=True)
    page = context.new_page()
    remote_requests = []
    page.on("request", lambda request: remote_requests.append(request.url)
            if request.url.startswith(("https://", "http://")) else None)
    page.goto((directory / "build-plan.html").as_uri())
    expect(page.locator(".gantt .arrow path")).to_have_count(4)
    task = page.get_by_role("button", name="Build difficulty filters · Proposed", exact=True)
    task.press("Space")
    expect(page.get_by_role("dialog", name="Build difficulty filters", exact=True)).to_be_visible()
    page.keyboard.press("Escape")
    expect(task).to_be_focused()
    assert not remote_requests, remote_requests
    context.close()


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
                exercise_catalog_views(browser, f"http://127.0.0.1:{server.server_port}")
                exercise_design_system(browser, f"http://127.0.0.1:{server.server_port}")
                exercise_theme_toggle(browser, f"http://127.0.0.1:{server.server_port}")
                exercise_assembly_batch(browser, f"http://127.0.0.1:{server.server_port}")
                exercise_offline_gantt(browser, directory)
                page = browser.new_page()
                page.goto((directory / "dashboard.html").as_uri())
                expect(page.get_by_role("heading", name="Review dashboard")).to_be_visible()
                page.goto((directory / "index.html").as_uri())
                expect_captures(page)
                browser.close()
        finally:
            server.shutdown()
            worker.join()
    print("Verified offline dashboard, Canvas, Catalog, Design System, theme toggle, Gantt schedule and feedback round trip.")

if __name__ == "__main__":
    main()
