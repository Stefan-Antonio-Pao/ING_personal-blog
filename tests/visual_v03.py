import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright


BASE_URL = "http://127.0.0.1:4321"
ARTIFACTS = Path(__file__).parent / "artifacts"
DIST = Path(__file__).parent.parent / "dist"
STATIC_DIST = os.environ.get("ARCHIVE_TEST_DIST") == "1"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def browser_context(browser, **kwargs):
    context = browser.new_context(**kwargs)
    if not STATIC_DIST:
        return context

    def serve_dist(route) -> None:
        request_path = unquote(urlparse(route.request.url).path)
        if request_path.endswith("/"):
            request_path += "index.html"
        target = (DIST / request_path.lstrip("/")).resolve()
        if DIST.resolve() not in target.parents or not target.is_file():
            route.fulfill(status=404, body="Not found")
            return
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        route.fulfill(path=str(target), content_type=content_type)

    context.route(f"{BASE_URL}/**", serve_dist)
    return context


def wait_for_opening(page) -> None:
    page.wait_for_load_state("networkidle")
    page.wait_for_function(
        "() => document.querySelector('[data-archive-experience]')?.dataset.state === 'ready'"
    )
    page.wait_for_timeout(1800)


def canvas_snapshot(page) -> str:
    return page.locator("[data-particle-field]").evaluate("canvas => canvas.toDataURL()")


def open_control_center(page) -> None:
    if page.locator("[data-control-toggle]").get_attribute("aria-expanded") != "true":
        page.locator("[data-control-toggle]").click()
        page.wait_for_timeout(900)


def close_control_center(page) -> None:
    if page.locator("[data-control-toggle]").get_attribute("aria-expanded") == "true":
        page.locator("[data-control-close]").click()
        page.wait_for_function(
            "() => document.querySelector('[data-control-center]')?.getAttribute('aria-hidden') === 'true'"
        )
        page.locator("[data-control-center]").wait_for(state="hidden")


def desktop_checks(browser) -> list[str]:
    context = browser_context(browser,
        viewport={"width": 1440, "height": 900},
        reduced_motion="no-preference",
    )
    page = context.new_page()
    errors: list[str] = []
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.add_init_script("localStorage.clear()")
    page.goto(f"{BASE_URL}/zh/")
    wait_for_opening(page)

    first_frame = canvas_snapshot(page)
    page.wait_for_timeout(650)
    second_frame = canvas_snapshot(page)
    atmosphere_visibility = page.evaluate(
        """() => ({
          zIndex: Number(getComputedStyle(document.querySelector('.atmosphere')).zIndex),
          solarLayerCount: document.querySelectorAll('.atmosphere__vortex,.atmosphere__flow').length,
          rayDisplays: [
            getComputedStyle(document.querySelector('.astrolabe__orbit'), '::before').display,
            getComputedStyle(document.querySelector('.astrolabe__orbit'), '::after').display,
          ],
          canvasOpacity: Number(getComputedStyle(document.querySelector('[data-particle-field]')).opacity)
        })"""
    )
    require(first_frame != second_frame, "Particle field is not changing between frames")
    require(atmosphere_visibility["zIndex"] >= 0, f"Animated atmosphere is still behind the page background: {atmosphere_visibility}")
    require(atmosphere_visibility["solarLayerCount"] == 0 and all(value == "none" for value in atmosphere_visibility["rayDisplays"]), f"Removed solar-ray layers became visible again: {atmosphere_visibility}")
    require(atmosphere_visibility["canvasOpacity"] > .7, f"Particle field is imperceptible: {atmosphere_visibility}")
    require(page.locator(".atmosphere__aurora,.atmosphere__caustic,.atmosphere__beam,.atmosphere__ribbon,.atmosphere__meteor").count() == 0,
            "A broad animated glow layer still exists in the archive background")

    before = page.evaluate(
        """() => ['.opening-depth--far','.opening-depth--mid','.opening-depth--near','.astrolabe']
          .map(selector => getComputedStyle(document.querySelector(selector)).transform)"""
    )
    page.mouse.move(1240, 180)
    page.wait_for_timeout(900)
    after = page.evaluate(
        """() => ['.opening-depth--far','.opening-depth--mid','.opening-depth--near','.astrolabe']
          .map(selector => getComputedStyle(document.querySelector(selector)).transform)"""
    )
    require(before != after, "Opening depth layers did not respond to the pointer")
    require(len(set(after)) == 4, "Opening depth layers are moving as a single flat plane")
    title_metrics = page.locator(".opening-scene h1").evaluate(
        """el => {
          const span = el.querySelector('span');
          const style = getComputedStyle(el);
          const spanStyle = getComputedStyle(span);
          return {lineHeight: parseFloat(style.lineHeight), fontSize: parseFloat(style.fontSize),
                  paddingTop: parseFloat(spanStyle.paddingTop)};
        }"""
    )
    require(title_metrics["lineHeight"] > title_metrics["fontSize"] * .85, "Title line box still clips tall ascenders")
    require(title_metrics["paddingTop"] > 0, "Title glyphs have no ascender safety space")

    opening_actions = page.locator("[data-opening-actions]").evaluate(
        """el => {
          const buttons = [...el.querySelectorAll('.archive-action')];
          return {direction: getComputedStyle(el).flexDirection,
            widths: buttons.map(button => button.getBoundingClientRect().width),
            arrows: buttons.map(button => button.lastElementChild.textContent.trim())};
        }"""
    )
    require(opening_actions["direction"] == "column", f"Opening actions are not vertically stacked: {opening_actions}")
    require(max(opening_actions["widths"]) - min(opening_actions["widths"]) < 1, f"Opening action widths do not match: {opening_actions}")
    require(opening_actions["arrows"] == ["→", "→"], f"Opening action arrows are inconsistent: {opening_actions}")
    require(page.locator(".scroll-cue").count() == 0, "The removed Descend cue still exists")

    button = page.locator("[data-enter-archive]")
    bounds = button.bounding_box()
    require(bounds is not None, "Enter button has no bounds")
    page.mouse.move(bounds["x"] + 14, bounds["y"] + bounds["height"] / 2)
    page.wait_for_timeout(180)
    glass_left = button.evaluate(
        "el => ({x: el.style.getPropertyValue('--glass-x'), intensity: parseFloat(el.style.getPropertyValue('--glass-intensity'))})"
    )
    page.mouse.move(bounds["x"] + bounds["width"] - 14, bounds["y"] + bounds["height"] / 2)
    page.wait_for_timeout(180)
    glass_right = button.evaluate(
        "el => ({x: el.style.getPropertyValue('--glass-x'), intensity: parseFloat(el.style.getPropertyValue('--glass-intensity'))})"
    )
    require(glass_left["x"] != glass_right["x"], "Glass light position does not follow the pointer")
    require(glass_left["intensity"] > 0 and glass_right["intensity"] > 0, "Glass light never becomes active")
    cursor_night = page.evaluate(
        """() => ({display: getComputedStyle(document.querySelector('[data-interaction-canvas]')).display,
          mode: document.querySelector('[data-interaction-canvas]').dataset.cursorMode,
          trailLifetime: Number(document.querySelector('[data-interaction-canvas]').dataset.cursorTrailLifetime),
          trailLimit: Number(document.querySelector('[data-interaction-canvas]').dataset.cursorTrailLimit),
          color: getComputedStyle(document.documentElement).getPropertyValue('--cursor-light').trim(),
          bloom: getComputedStyle(document.querySelector('.atmosphere__cursor-bloom')).display})"""
    )
    require(cursor_night["display"] != "none" and cursor_night["mode"] == "ring-trail" and cursor_night["bloom"] != "none", f"Nightfall cursor system is not permanently visible: {cursor_night}")
    require(cursor_night["trailLifetime"] == 22 and cursor_night["trailLimit"] == 22,
            f"Rich cursor trail no longer defines the shared length: {cursor_night}")
    require(cursor_night["color"] == "#c6a66a", f"Nightfall cursor does not use the archive gold: {cursor_night}")
    page.mouse.move(1060, 320)
    page.wait_for_timeout(50)
    cursor_sync = page.evaluate(
        """() => {
          const bloom = document.querySelector('.atmosphere__cursor-bloom').getBoundingClientRect();
          const canvas = document.querySelector('[data-interaction-canvas]');
          return {mode:canvas.dataset.cursorMode, bloom:[bloom.x+bloom.width/2,bloom.y+bloom.height/2],
            head:[Number(canvas.dataset.pointerX),Number(canvas.dataset.pointerY)]};
        }"""
    )
    require(cursor_sync["mode"] == "ring-trail", f"Cursor head and trail are not rendered by one Canvas: {cursor_sync}")
    for position in [cursor_sync["bloom"], cursor_sync["head"]]:
        require(abs(position[0] - 1060) < 2 and abs(position[1] - 320) < 2, f"Cursor, trail, and bloom do not share one pointer clock: {cursor_sync}")
    button_bounds = button.bounding_box()
    page.mouse.move(button_bounds["x"] + button_bounds["width"] / 2, button_bounds["y"] + button_bounds["height"] / 2)
    page.wait_for_timeout(420)
    cursor_interactive = page.locator("[data-interaction-canvas]").get_attribute("data-cursor-interactive")
    require(cursor_interactive == "true" and page.locator("[data-cursor-status]").count() == 0,
            f"Control cursor feedback still relies on a competing DOM cursor: interactive={cursor_interactive}")
    glass_radius = button.evaluate("el => getComputedStyle(el, '::after').backgroundImage")
    require("168px" in glass_radius, f"Control glass-light radius was not enlarged: {glass_radius}")
    page.screenshot(path=str(ARTIFACTS / "v03-opening-nightfall.png"))

    button.click()
    page.wait_for_function(
        "() => document.querySelector('[data-archive-experience]')?.dataset.state === 'entered'"
    )
    page.wait_for_timeout(1900)
    require(
        page.locator("[data-archive-experience]").get_attribute("data-quality") != "core-art",
        "Automatic visual quality incorrectly removed the primary motion system",
    )
    require(page.locator("[data-section-progress]").is_visible(), "Desktop chapter indicator is hidden")
    require(page.locator("[data-section-target].is-active").count() == 1, "Chapter indicator has an invalid active state")
    require(page.locator(".direction-orbit__core").text_content().strip() == "Stefan Pao", "Identity orbit still uses the SP abbreviation")
    orbit_item = page.locator(".direction-orbit__item").first
    orbit_idle = orbit_item.evaluate(
        "el => ({intensity:parseFloat(getComputedStyle(el).getPropertyValue('--glass-intensity')), light:parseFloat(getComputedStyle(el,'::before').opacity)})"
    )
    orbit_bounds = orbit_item.bounding_box()
    require(orbit_bounds is not None, "Direction glass item has no bounds")
    page.mouse.move(orbit_bounds["x"] + orbit_bounds["width"] / 2, orbit_bounds["y"] + orbit_bounds["height"] / 2)
    page.wait_for_timeout(240)
    orbit_hover = orbit_item.evaluate(
        "el => ({intensity:parseFloat(getComputedStyle(el).getPropertyValue('--glass-intensity')), light:parseFloat(getComputedStyle(el,'::before').opacity)})"
    )
    page.mouse.move(60, 130)
    page.wait_for_timeout(620)
    orbit_leave = orbit_item.evaluate(
        "el => ({intensity:parseFloat(getComputedStyle(el).getPropertyValue('--glass-intensity')), light:parseFloat(getComputedStyle(el,'::before').opacity)})"
    )
    require(orbit_idle["intensity"] == 0 and orbit_idle["light"] == 0,
            f"Direction glass starts with a stuck internal light: {orbit_idle}")
    require(orbit_hover["intensity"] > .4 and orbit_hover["light"] > 0,
            f"Direction glass does not illuminate under the pointer: {orbit_hover}")
    require(orbit_leave["intensity"] == 0 and orbit_leave["light"] == 0,
            f"Direction glass light does not reset after pointer leave: {orbit_leave}")
    desktop_scrollbar = page.evaluate("getComputedStyle(document.documentElement).scrollbarWidth")
    require(desktop_scrollbar == "none", f"Desktop archive scrollbar is still visible: {desktop_scrollbar}")
    header_geometry = page.evaluate(
        """() => {
          const seal = document.querySelector('.archive-seal').getBoundingClientRect();
          const nav = document.querySelector('.archive-nav').getBoundingClientRect();
          const control = document.querySelector('[data-control-toggle]').getBoundingClientRect();
          return {sealWidth: seal.width, controlWidth: control.width,
                  navCenter: (nav.left + nav.right) / 2, viewportCenter: innerWidth / 2,
                  sealInset: seal.left, controlInset: innerWidth - control.right};
        }"""
    )
    require(abs(header_geometry["sealWidth"] - header_geometry["controlWidth"]) < .5, f"ARCHIVE and CONTROL do not occupy equal widths: {header_geometry}")
    require(abs(header_geometry["navCenter"] - header_geometry["viewportCenter"]) < .5, f"Primary navigation is not truly centered: {header_geometry}")
    require(abs(header_geometry["sealInset"] - header_geometry["controlInset"]) < .5, f"Header side rails are not symmetric: {header_geometry}")
    require(page.locator(".effects-control").count() == 0, "Legacy bottom effects control still exists")
    require(not page.locator("[data-control-center]").is_visible(), "Control center is open by default")
    open_control_center(page)
    require(page.locator("[data-control-center]").is_visible(), "CONTROL did not open its secondary control center")
    require(page.locator("[data-control-toggle] > span").last.text_content().strip() == "控制", "Chinese CONTROL trigger is not localized")
    require(page.locator("[data-effects-toggle]").is_visible(), "Effects control is not reachable inside CONTROL")
    page.locator("[data-effects-toggle]").click()
    require(page.locator("[data-effects-toggle]").get_attribute("data-effects-state") == "rich", "CONTROL effects control did not switch to rich mode")
    require(page.locator("[data-archive-experience]").get_attribute("data-motion-policy") == "full", "Rich mode did not activate the full motion path")
    close_control_center(page)
    require(not page.locator("[data-control-center]").is_visible(), "CONTROL did not close before the chapter indicator check")
    indicator_collapsed = page.locator("[data-section-progress]").evaluate(
        """el => ({width: el.getBoundingClientRect().width,
          right: el.getBoundingClientRect().right,
          labelOpacity: parseFloat(getComputedStyle(el.querySelector('b')).opacity)})"""
    )
    overview_left = page.locator(".archive-hero__content").evaluate("el => el.getBoundingClientRect().left")
    require(indicator_collapsed["width"] < 56, f"Chapter indicator does not contract: {indicator_collapsed}")
    require(indicator_collapsed["labelOpacity"] == 0, f"Contracted indicator still exposes labels: {indicator_collapsed}")
    require(indicator_collapsed["right"] < overview_left - 20, f"Contracted indicator collides with content: indicator={indicator_collapsed}, content={overview_left}")
    page.locator("[data-section-progress]").hover()
    page.wait_for_timeout(1200)
    indicator_expanded = page.locator("[data-section-progress]").evaluate(
        """el => ({width: el.getBoundingClientRect().width,
          labelOpacity: parseFloat(getComputedStyle(el.querySelector('b')).opacity),
          backdrop: getComputedStyle(el).backdropFilter,
          background: getComputedStyle(el).backgroundColor,
          shadow: getComputedStyle(el).boxShadow})"""
    )
    require(indicator_expanded["width"] > 150 and indicator_expanded["labelOpacity"] > .8, f"Chapter indicator does not expand on hover: {indicator_expanded}")
    require(
        "blur" in indicator_expanded["backdrop"] or indicator_expanded["background"] != "rgba(0, 0, 0, 0)" or indicator_expanded["shadow"] != "none",
        f"Expanded chapter indicator has no protective surface: {indicator_expanded}",
    )
    page.mouse.move(900, 450)
    background_opacity_before_transition = page.locator(".atmosphere__grain").evaluate("el => Number(getComputedStyle(el).opacity)")

    initial_scroll = page.evaluate("scrollY")
    for delta in [3, 4, 5]:
        page.mouse.wheel(0, delta)
    page.wait_for_timeout(80)
    require(page.evaluate("scrollY") == initial_scroll, "Sub-threshold trackpad motion leaked into linear scrolling")
    for delta in [4, 5]:
        page.mouse.wheel(0, delta)
        page.wait_for_timeout(18)
    page.wait_for_function("() => document.querySelector('[data-archive-experience]').dataset.sectionTransition === 'true'", timeout=1000)
    page.wait_for_function("() => Number(getComputedStyle(document.querySelector('[data-section-portal]')).opacity) >= .48", timeout=1200)
    transition_frame = page.evaluate(
        """() => ({
          scroll: scrollY,
          transition: document.querySelector('[data-archive-experience]').dataset.sectionTransition,
          effects: document.documentElement.dataset.effects,
          reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
          quality: document.querySelector('[data-archive-experience]').dataset.quality,
          motionPolicy: document.querySelector('[data-archive-experience]').dataset.motionPolicy,
          portalRun: document.querySelector('[data-section-portal]').dataset.portalRun,
          portalPlaying: document.querySelector('[data-section-portal]').classList.contains('is-playing'),
          entering: document.querySelector('#signature-work').classList.contains('is-section-entering'),
          preparing: document.querySelector('#signature-work').classList.contains('is-section-preparing'),
          portalOpacity: parseFloat(getComputedStyle(document.querySelector('[data-section-portal]')).opacity),
          portalAnimations: document.querySelector('[data-section-portal]').getAnimations({subtree:true}).filter(animation => animation.playState === 'running').length,
          removedDisplays: Array.from(document.querySelectorAll('.section-portal__shockwave,.section-portal__iris,.section-portal__constellation,.section-portal__core')).map(el => getComputedStyle(el).display),
          removedAnimations: Array.from(document.querySelectorAll('.section-portal__shockwave,.section-portal__iris,.section-portal__constellation,.section-portal__core')).reduce((count,el) => count + el.getAnimations().filter(animation => animation.playState === 'running').length, 0),
          arrivalAnimations: document.querySelector('#signature-work').getAnimations({subtree:true}).filter(animation => animation.playState === 'running').length
        })"""
    )
    background_opacity_during_transition = page.locator(".atmosphere__grain").evaluate("el => Number(getComputedStyle(el).opacity)")
    require(abs(background_opacity_during_transition - background_opacity_before_transition) < .01,
            f"Transition still abruptly brightens the persistent background: before={background_opacity_before_transition}, during={background_opacity_during_transition}")
    signature_target = page.locator("#signature-work").evaluate("el => el.getBoundingClientRect().top + scrollY")
    require(transition_frame["scroll"] > 0 and abs(transition_frame["scroll"] - signature_target) > 15, f"Section switch has no animated intermediate frame: {transition_frame}")
    require(transition_frame["transition"] == "true" and (transition_frame["entering"] or transition_frame["preparing"]), f"Section transition effects are inactive: {transition_frame}")
    require(transition_frame["portalPlaying"], f"Full-screen spatial portal did not enter its visible playback state: {transition_frame}")
    require(transition_frame["portalAnimations"] >= 3, f"Remaining Rich transition layers are inactive: {transition_frame}")
    require(all(display == "none" for display in transition_frame["removedDisplays"]) and transition_frame["removedAnimations"] == 0,
            f"Rich transition still plays a tunnel, ripple, or black-hole layer: {transition_frame}")
    require(page.locator(".section-portal__tunnel,.section-portal__flash").count() == 0, "Experimental tunnel or flash layers still exist")
    portal_easings = page.locator("[data-section-portal]").evaluate(
        "el => el.getAnimations({subtree:true}).map(animation => animation.effect.getTiming().easing)"
    )
    require(portal_easings and all(easing != "linear" for easing in portal_easings), f"Portal still contains linear animations: {portal_easings}")
    rich_render_budget = page.locator("[data-particle-field]").evaluate(
        """canvas => ({count: Number(canvas.dataset.particleCount), ratio: canvas.width / innerWidth,
          drift:Number(canvas.dataset.driftAmplitude), speed:Number(canvas.dataset.motionSpeed),
          trail:canvas.dataset.particleTrail, glow:Number(canvas.dataset.glowRadius)})"""
    )
    require(225 < rich_render_budget["count"] <= 250 and rich_render_budget["ratio"] <= 1.55
            and rich_render_budget["drift"] >= 1.7 and rich_render_budget["speed"] <= .7
            and rich_render_budget["trail"] == "none" and rich_render_budget["glow"] >= 8.5,
            f"Rich particle replacement is outside its visual/performance budget: {rich_render_budget}")
    rich_ray_count = page.locator(".atmosphere__vortex,.atmosphere__flow").count()
    require(rich_ray_count == 0, f"Sun-like conic ray layers remain in Rich mode: {rich_ray_count}")
    require(page.locator(".atmosphere__pulse").count() == 0, "Periodic full-background light pulse still exists")
    require(transition_frame["arrivalAnimations"] >= 2, f"Incoming section has no visible monotonic choreography: {transition_frame}")
    page.screenshot(path=str(ARTIFACTS / "v03-transition-nightfall.png"))
    page.wait_for_function("() => document.querySelector('[data-archive-experience]').dataset.sectionTransition === 'false'", timeout=4000)
    background_opacity_after_transition = page.locator(".atmosphere__grain").evaluate("el => Number(getComputedStyle(el).opacity)")
    require(abs(background_opacity_after_transition - background_opacity_before_transition) < .01,
            f"Background brightness jumps when the transition settles: before={background_opacity_before_transition}, after={background_opacity_after_transition}")
    maximum_scroll = float(page.locator("[data-archive-experience]").get_attribute("data-section-max-scroll") or "0")
    minimum_scroll = float(page.locator("[data-archive-experience]").get_attribute("data-section-min-scroll") or "0")
    require(maximum_scroll <= signature_target + 2 and minimum_scroll >= initial_scroll - 2,
            f"Section motion still overshoots or rebounds: min={minimum_scroll}, max={maximum_scroll}, target={signature_target}")
    require(
        page.locator("[data-archive-experience]").get_attribute("data-active-section") == "1",
        "One trackpad gesture did not advance exactly one section",
    )
    signature_top = page.locator("#signature-work").evaluate("el => el.getBoundingClientRect().top + scrollY")
    require(abs(page.evaluate("scrollY") - signature_top) < 4, "Section paging did not settle at an exact viewport boundary")
    page.screenshot(path=str(ARTIFACTS / "v03-signature-nightfall.png"))

    first_vortex_frame = page.locator("[data-vortex-canvas]").evaluate("canvas => canvas.toDataURL()")
    page.wait_for_timeout(520)
    second_vortex_frame = page.locator("[data-vortex-canvas]").evaluate("canvas => canvas.toDataURL()")
    black_hole = page.evaluate(
        """() => {
          const element = document.querySelector('.signature-frame__void');
          const style = getComputedStyle(element);
          return { ratio: element.getBoundingClientRect().width / element.parentElement.getBoundingClientRect().width,
                   animation: style.animationName,
                   canvasWidth: document.querySelector('[data-vortex-canvas]').width };
        }"""
    )
    require(black_hole["ratio"] < .19, "Black-hole void is still oversized like an eye")
    require(black_hole["canvasWidth"] > 300, "Procedural vortex canvas is not rendered")
    require(first_vortex_frame != second_vortex_frame, "Procedural vortex is static")

    vortex_frame = page.locator("[data-vortex-frame]")
    vortex_idle = page.evaluate(
        """() => {
          const frame = document.querySelector('[data-vortex-frame]');
          const bounds = frame.getBoundingClientRect();
          return {rect: [bounds.x, bounds.y, bounds.width, bounds.height],
                  frameTransform: getComputedStyle(frame).transform,
                  frameShadow: getComputedStyle(frame).boxShadow,
                  canvasFilter: getComputedStyle(document.querySelector('[data-vortex-canvas]')).filter,
                  holeShadow: getComputedStyle(document.querySelector('.signature-frame__void')).boxShadow};
        }"""
    )
    vortex_frame.hover(position={"x": 250, "y": 300})
    rotation_before_hover = float(page.locator("[data-vortex-canvas]").get_attribute("data-rotation-clock") or "0")
    page.wait_for_timeout(1250)
    vortex_hover = page.evaluate(
        """() => {
          const frame = document.querySelector('[data-vortex-frame]');
          const bounds = frame.getBoundingClientRect();
          return {
            active: frame.classList.contains('is-vortex-hovering'),
            strength: Number(document.querySelector('[data-vortex-canvas]').dataset.hoverStrength),
            rect: [bounds.x, bounds.y, bounds.width, bounds.height],
            frameTransform: getComputedStyle(frame).transform,
            frameShadow: getComputedStyle(frame).boxShadow,
            canvasFilter: getComputedStyle(document.querySelector('[data-vortex-canvas]')).filter,
            holeShadow: getComputedStyle(document.querySelector('.signature-frame__void')).boxShadow,
            ringAnimation: getComputedStyle(document.querySelector('.signature-frame__void'), '::before').animationName
          };
        }"""
    )
    require(vortex_hover["active"] and .18 < vortex_hover["strength"] < .8, f"Cursed Canvas hover acceleration is missing or too abrupt: {vortex_hover}")
    require(vortex_hover["rect"] == vortex_idle["rect"] and vortex_hover["frameTransform"] == vortex_idle["frameTransform"], f"Cursed Canvas frame moved during internal hover: idle={vortex_idle}, hover={vortex_hover}")
    require(vortex_hover["frameShadow"] == vortex_idle["frameShadow"], f"Cursed Canvas frame itself glows on hover: idle={vortex_idle}, hover={vortex_hover}")
    require(vortex_hover["canvasFilter"] != vortex_idle["canvasFilter"] and vortex_hover["holeShadow"] != vortex_idle["holeShadow"], f"Only the inner black hole should gain glow: idle={vortex_idle}, hover={vortex_hover}")
    require(vortex_hover["ringAnimation"] == "black-hole-ring-turn", f"Black-hole accretion ring has no idle rotation: {vortex_hover}")
    rotation_during_hover = float(page.locator("[data-vortex-canvas]").get_attribute("data-rotation-clock") or "0")
    require(rotation_during_hover > rotation_before_hover, "Black-hole vortex did not continue rotating while hovered")
    page.screenshot(path=str(ARTIFACTS / "v04-vortex-hover-nightfall.png"))
    page.mouse.move(1100, 420)
    page.wait_for_timeout(800)
    rotation_after_leave = float(page.locator("[data-vortex-canvas]").get_attribute("data-rotation-clock") or "0")
    require(rotation_after_leave > rotation_during_hover, "Black-hole vortex reversed or stopped after hover ended")

    first_portal_run = int(page.locator("[data-section-portal]").get_attribute("data-portal-run") or "0")
    page.mouse.wheel(0, -130)
    page.wait_for_timeout(520)
    backward_replay = page.locator("[data-section-portal]").evaluate(
        """el => ({run: Number(el.dataset.portalRun), playing: el.classList.contains('is-playing'),
          running: el.getAnimations({subtree:true}).filter(animation => animation.playState === 'running').length})"""
    )
    require(backward_replay["run"] > first_portal_run and backward_replay["playing"], f"Backward portal transition did not replay: {backward_replay}")
    require(backward_replay["running"] >= 3, f"Backward Rich transition layers are not animating: {backward_replay}")
    page.wait_for_timeout(1900)
    require(page.locator("[data-archive-experience]").get_attribute("data-active-section") == "0", "Backward section transition did not settle")

    page.mouse.wheel(0, 130)
    page.wait_for_timeout(520)
    forward_replay = page.locator("[data-section-portal]").evaluate(
        """el => ({run: Number(el.dataset.portalRun), playing: el.classList.contains('is-playing'),
          running: el.getAnimations({subtree:true}).filter(animation => animation.playState === 'running').length})"""
    )
    require(forward_replay["run"] > backward_replay["run"] and forward_replay["playing"], f"Forward portal transition did not replay after returning: {forward_replay}")
    require(forward_replay["running"] >= 3, f"Repeated forward Rich transition layers are not animating: {forward_replay}")
    page.screenshot(path=str(ARTIFACTS / "v03-transition-replay-nightfall.png"))
    page.wait_for_timeout(1900)
    require(page.locator("[data-archive-experience]").get_attribute("data-active-section") == "1", "Repeated forward transition did not settle")

    page.mouse.wheel(0, 130)
    page.wait_for_timeout(2050)
    require(
        page.locator("[data-archive-experience]").get_attribute("data-active-section") == "2",
        "Section paging did not unlock for the next deliberate gesture",
    )
    desktop_gutters = page.locator("#human-impact").evaluate(
        "el => ({left: el.getBoundingClientRect().left, right: innerWidth - el.getBoundingClientRect().right})"
    )
    require(desktop_gutters["left"] >= 80 and desktop_gutters["right"] >= 80, f"Desktop content gutters are unsafe: {desktop_gutters}")
    chinese_breaking = page.locator(".impact-intro h2").evaluate(
        "el => ({wordBreak: getComputedStyle(el).wordBreak, lineBreak: getComputedStyle(el).lineBreak, textWrap: getComputedStyle(el).textWrap})"
    )
    require(chinese_breaking["lineBreak"] == "strict", f"Strict Chinese line breaking is missing: {chinese_breaking}")

    open_control_center(page)
    theme_widths = [page.locator("[data-theme-toggle]").evaluate("el => parseFloat(getComputedStyle(el).width)")]
    page.locator("[data-theme-toggle]").click()
    page.wait_for_timeout(650)
    theme_widths.append(page.locator("[data-theme-toggle]").evaluate("el => parseFloat(getComputedStyle(el).width)"))
    day = page.evaluate(
        """() => ({
          theme: document.documentElement.dataset.theme,
          page: getComputedStyle(document.documentElement).getPropertyValue('--page-bg').trim(),
          accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
          cool: getComputedStyle(document.documentElement).getPropertyValue('--theme-cool').trim(),
          coolSoft: getComputedStyle(document.documentElement).getPropertyValue('--theme-cool-soft').trim(),
          surfaceSoft: getComputedStyle(document.documentElement).getPropertyValue('--surface-soft').trim(),
          poemSoft: getComputedStyle(document.documentElement).getPropertyValue('--poem-surface-soft').trim(),
          cursor: getComputedStyle(document.documentElement).getPropertyValue('--cursor-light').trim()
        })"""
    )
    require(day == {"theme": "day", "page": "#efede9", "accent": "#ad7448", "cool": "#8f554f",
                    "coolSoft": "#b98a7d", "surfaceSoft": "#e9e3df", "poemSoft": "#eee6e3", "cursor": "#784743"},
            f"Unexpected Daybreak terracotta tokens: {day}")
    require(page.locator("[data-theme-icon]").text_content() == "☼", "Daybreak does not have a distinct sun icon")
    artifact_day = page.evaluate(
        """() => ({
          base: getComputedStyle(document.documentElement).getPropertyValue('--artifact-base').trim(),
          mid: getComputedStyle(document.documentElement).getPropertyValue('--artifact-mid').trim(),
          canvas: getComputedStyle(document.querySelector('.signature-frame__canvas')).backgroundImage
        })"""
    )
    require(artifact_day["base"] == "#f2e8dc" and artifact_day["mid"] == "#d8bda3", f"Cursed Canvas did not switch to its warm Daybreak palette: {artifact_day}")
    close_control_center(page)
    page.locator('[data-section-target="signature-work"]').click()
    page.wait_for_timeout(2050)
    page.screenshot(path=str(ARTIFACTS / "v03-signature-daybreak.png"))
    page.locator('[data-section-target="archive-writing"]').click()
    page.wait_for_timeout(2600)
    writing_navigation = page.evaluate(
        """() => { const root = document.querySelector('[data-archive-experience]');
          return {active: root.dataset.activeSection, transition: root.dataset.sectionTransition,
                  paging: root.dataset.paging, scroll: scrollY,
                  target: document.querySelector('#archive-writing').offsetTop,
                  run: root.dataset.portalRun}; }"""
    )
    require(writing_navigation["active"] == "3" and writing_navigation["transition"] == "false", f"Chapter indicator did not settle in the writing room: {writing_navigation}")
    page.wait_for_timeout(320)
    feature_sizes = page.evaluate(
        """() => {
          const signature = document.querySelector('.signature-frame').getBoundingClientRect();
          const poem = document.querySelector('.poem-leaf').getBoundingClientRect();
          return {signature: [signature.width, signature.height], poem: [poem.width, poem.height]};
        }"""
    )
    require(abs(feature_sizes["signature"][0] - feature_sizes["poem"][0]) < 2, f"Feature artwork widths differ: {feature_sizes}")
    require(abs(feature_sizes["signature"][1] - feature_sizes["poem"][1]) < 2, f"Feature artwork heights differ: {feature_sizes}")
    writing_center = page.evaluate(
        """() => {
          const poem = document.querySelector('.poem-leaf').getBoundingClientRect();
          const header = document.querySelector('.archive-header').getBoundingClientRect().height;
          return {actual: (poem.top + poem.bottom) / 2, expected: header + (innerHeight - header) / 2};
        }"""
    )
    page.screenshot(path=str(ARTIFACTS / "v03-writing-daybreak.png"))
    require(abs(writing_center["actual"] - writing_center["expected"]) < 12, f"Writing artwork is not vertically centered: {writing_center}")

    page.locator('[data-section-target="archive-now"]').click()
    page.wait_for_function("() => document.querySelector('[data-archive-experience]').dataset.activeSection === '4' && document.querySelector('[data-archive-experience]').dataset.sectionTransition === 'false'", timeout=5000)
    page.wait_for_timeout(320)
    now_alignment = page.locator(".now-ledger > div").first.evaluate(
        """el => {
          const term = el.querySelector('dt').getBoundingClientRect();
          const detail = el.querySelector('dd').getBoundingClientRect();
          return {alignItems: getComputedStyle(el).alignItems, topDelta: Math.abs(term.top - detail.top)};
        }"""
    )
    page.screenshot(path=str(ARTIFACTS / "v03-now-daybreak.png"))
    require(now_alignment["alignItems"] == "baseline" and now_alignment["topDelta"] <= 9, f"Now ledger labels and values are not vertically aligned: {now_alignment}")

    open_control_center(page)
    page.locator("[data-theme-toggle]").click()
    theme_widths.append(page.locator("[data-theme-toggle]").evaluate("el => parseFloat(getComputedStyle(el).width)"))
    require(page.locator("[data-theme-icon]").text_content() == "◑", "System theme does not have a distinct system icon")
    page.locator("[data-theme-toggle]").click()
    theme_widths.append(page.locator("[data-theme-toggle]").evaluate("el => parseFloat(getComputedStyle(el).width)"))
    require(page.locator("[data-theme-icon]").text_content() == "☾", "Nightfall does not have a distinct moon icon")
    page.locator("[data-theme-toggle]").click()
    require(max(theme_widths) - min(theme_widths) < .5, f"Theme control changes width between labels: {theme_widths}")
    effects_widths = [page.locator("[data-effects-toggle]").evaluate("el => parseFloat(getComputedStyle(el).width)")]
    page.locator("[data-effects-toggle]").click()
    effects_widths.append(page.locator("[data-effects-toggle]").evaluate("el => parseFloat(getComputedStyle(el).width)"))
    page.locator("[data-effects-toggle]").click()
    effects_widths.append(page.locator("[data-effects-toggle]").evaluate("el => parseFloat(getComputedStyle(el).width)"))
    require(max(effects_widths) - min(effects_widths) < .5, f"Effects control changes width between labels: {effects_widths}")

    close_control_center(page)
    page.locator('[data-section-target="archive-contact"]').click()
    page.wait_for_function("() => document.querySelector('[data-typewriter]')?.dataset.typewriterPhase === 'typing'", timeout=3200)
    page.wait_for_timeout(360)
    partial_type = page.locator("[data-typewriter-text]").text_content() or ""
    require(0 < len(partial_type) < len("群星仍在迁徙，故事将在下一次抵达时续写。"), f"Typewriter has no visible progressive state: {partial_type}")
    page.wait_for_function("() => document.querySelector('[data-typewriter]')?.dataset.typewriterPhase === 'holding'", timeout=5000)
    page.wait_for_function("() => document.querySelector('[data-typewriter]')?.dataset.typewriterPhase === 'erasing'", timeout=4000)
    page.wait_for_timeout(140)
    erased_type = page.locator("[data-typewriter-text]").text_content() or ""
    require(len(erased_type) < len("群星仍在迁徙，故事将在下一次抵达时续写。"), f"Typewriter never erases for the next cycle: {erased_type}")
    page.wait_for_function("() => document.querySelector('[data-typewriter]')?.dataset.typewriterPhase === 'typing'", timeout=4000)
    page.wait_for_timeout(520)
    second_cycle_type = page.locator("[data-typewriter-text]").text_content() or ""
    require(0 < len(second_cycle_type) < len("群星仍在迁徙，故事将在下一次抵达时续写。"), f"Typewriter did not begin a second cycle: {second_cycle_type}")
    page.wait_for_function("() => document.querySelector('[data-typewriter]')?.dataset.typewriterPhase === 'holding'", timeout=5000)
    closing = page.locator(".archive-footer > p").evaluate(
        "el => ({text: el.textContent.trim(), size: parseFloat(getComputedStyle(el).fontSize)})"
    )
    require(closing["text"] == "群星仍在迁徙，故事将在下一次抵达时续写。", f"Unexpected closing copy: {closing}")
    require(closing["size"] < 52, f"Closing statement remains too dense: {closing}")
    typewriter_layout = page.locator("[data-typewriter]").evaluate(
        """el => ({
          whiteSpace: getComputedStyle(el).whiteSpace,
          height: el.getBoundingClientRect().height,
          fontSize: parseFloat(getComputedStyle(el).fontSize),
          fullText: el.querySelector('[data-typewriter-text]').textContent,
          viewport: [innerWidth, innerHeight],
          classes: document.documentElement.className,
          wrapMode: getComputedStyle(el).textWrapMode,
          wrapStyle: getComputedStyle(el).textWrapStyle
        })"""
    )
    require(typewriter_layout["whiteSpace"] == "nowrap", f"Desktop closing is not constrained to one line: {typewriter_layout}")
    require(typewriter_layout["height"] < typewriter_layout["fontSize"] * 1.6, f"Desktop closing wrapped to multiple lines: {typewriter_layout}")
    footer_center = page.evaluate(
        """() => {
          const text = document.querySelector('.archive-footer > p').getBoundingClientRect();
          const action = document.querySelector('.archive-footer > .archive-footer__contact').getBoundingClientRect();
          const header = document.querySelector('.archive-header').getBoundingClientRect().height;
          return {actual: (text.top + action.bottom) / 2, expected: header + (innerHeight - header) / 2};
        }"""
    )
    require(abs(footer_center["actual"] - footer_center["expected"]) < 28, f"Footer content is not vertically centered: {footer_center}")
    page.screenshot(path=str(ARTIFACTS / "v03-footer-daybreak.png"))

    page.goto(f"{BASE_URL}/zh/profile/")
    page.wait_for_load_state("networkidle")
    room_frame_one = canvas_snapshot(page)
    page.wait_for_timeout(650)
    room_frame_two = canvas_snapshot(page)
    require(room_frame_one != room_frame_two, "Secondary room particle field is static")
    require(not errors, f"Desktop console errors: {errors}")
    context.close()
    return [
        "continuous particles on home and room pages",
        "multi-depth pointer parallax",
        "position-driven glass light",
        "direction glass hover-and-leave light reset",
        "contracted and hover-expanded chapter indicator",
        "two independent trackpad gestures without clicking",
        "animated section transition frames",
        "Rich transition without tunnel, ripple, or black-hole layers",
        "monotonic section motion without overshoot or rebound",
        "forward, backward, and repeated-forward portal playback",
        "automatic quality preserves the primary motion system",
        "large-scale moving orbital background",
        "inward spiral vortex black hole",
        "cursor-responsive Cursed Canvas hover acceleration and glow",
        "warm Daybreak Cursed Canvas palette",
        "matching signature and writing artwork size",
        "writing artwork centered below the fixed header",
        "harmonized amber and terracotta Daybreak palette",
        "looping one-line typewriter closing and vertical centering",
        "fixed-width header utilities",
        "localized CONTROL center",
        "permanent theme-colored cursor, trail, and light",
        "vertical equal-width opening actions",
        "Rich particle and DPR render budget",
        "stable background brightness through transitions",
        "hidden desktop scrollbar",
        "distinct theme icons",
        "baseline-aligned now ledger",
    ]


def desktop_continuous_paging_checks(browser) -> list[str]:
    context = browser_context(browser,
        viewport={"width": 1366, "height": 820},
        reduced_motion="no-preference",
    )
    page = context.new_page()
    page.add_init_script("localStorage.clear()")
    page.goto(f"{BASE_URL}/zh/")
    wait_for_opening(page)
    mobile_opening_actions = page.locator("[data-opening-actions]").evaluate(
        """el => ({direction: getComputedStyle(el).flexDirection,
          arrows: [...el.querySelectorAll('.archive-action')].map(button => button.lastElementChild.textContent.trim())})"""
    )
    require(mobile_opening_actions == {"direction": "column", "arrows": ["→", "→"]}, f"Mobile opening actions are inconsistent: {mobile_opening_actions}")
    page.locator("[data-enter-archive]").click()
    page.wait_for_timeout(1500)

    page.mouse.wheel(0, 130)
    page.wait_for_timeout(50)
    page.mouse.wheel(0, 130)
    page.wait_for_timeout(2500)
    require(
        page.locator("[data-archive-experience]").get_attribute("data-active-section") == "1",
        "A second wheel input was queued instead of being ignored during the active transition",
    )

    page.wait_for_timeout(220)
    page.mouse.wheel(0, 130)
    page.wait_for_timeout(45)
    for delta in [130, -130, 130, 130]:
        page.mouse.wheel(0, delta)
        page.wait_for_timeout(18)
    page.wait_for_timeout(2500)
    require(
        page.locator("[data-archive-experience]").get_attribute("data-active-section") == "2",
        "Repeated wheel input during a transition advanced more than one section",
    )

    page.locator('[data-section-target="signature-work"]').click()
    page.wait_for_timeout(80)
    page.locator('[data-section-target="archive-writing"]').click()
    limited_state = page.evaluate(
        """() => {
          const root = document.querySelector('[data-archive-experience]');
          const exposed = [...document.querySelectorAll('[data-archive-section]')]
            .filter(section => !section.classList.contains('is-section-leaving') &&
              !section.classList.contains('is-section-preparing') &&
              !section.classList.contains('is-section-entering'))
            .flatMap(section => [...section.children])
            .filter(child => getComputedStyle(child).visibility !== 'hidden' && Number(getComputedStyle(child).opacity) > .01).length;
          return {queued: root.dataset.queuedSection ?? null, transition: root.dataset.sectionTransition, exposed};
        }"""
    )
    require(limited_state == {"queued": None, "transition": "true", "exposed": 0},
            f"Rapid direct navigation was queued or exposed adjacent components: {limited_state}")
    page.wait_for_timeout(2300)
    require(page.locator("[data-archive-experience]").get_attribute("data-active-section") == "1",
            "A chapter request made during the active transition was executed later")

    page.keyboard.press("ArrowDown")
    page.wait_for_timeout(70)
    for key in ["ArrowDown", "ArrowDown", "ArrowUp", "ArrowDown"]:
        page.keyboard.press(key)
        page.wait_for_timeout(18)
    page.wait_for_timeout(2300)
    require(page.locator("[data-archive-experience]").get_attribute("data-active-section") == "2",
            "Rapid keyboard paging advanced beyond the single permitted destination")
    context.close()
    return ["wheel input ignored until the current destination settles",
            "rapid chapter and keyboard input is limited to one transition",
            "adjacent-section components remain isolated"]


def desktop_accessibility_paging_checks(browser) -> list[str]:
    context = browser_context(browser,
        viewport={"width": 1280, "height": 800},
        has_touch=True,
        reduced_motion="reduce",
    )
    page = context.new_page()
    page.add_init_script("localStorage.clear()")
    page.goto(f"{BASE_URL}/zh/")
    wait_for_opening(page)
    page.locator("[data-enter-archive]").click()
    page.wait_for_timeout(180)
    require(not page.evaluate("matchMedia('(hover: hover)').matches"), "Accessibility test did not emulate hover:none")
    page.evaluate("window.dispatchEvent(new WheelEvent('wheel', {deltaY: 120, bubbles: true, cancelable: true}))")
    page.wait_for_function("() => document.querySelector('[data-archive-experience]').dataset.sectionTransition === 'true'", timeout=1200)
    calm_transition = page.locator("[data-section-portal]").evaluate(
        """el => ({run: Number(el.dataset.portalRun), playing: el.classList.contains('is-playing'),
          running: el.getAnimations({subtree:true}).filter(animation => animation.playState === 'running').length})"""
    )
    require(calm_transition["run"] > 0 and calm_transition["playing"] and calm_transition["running"] >= 4, f"Automatic calm transition was not instantiated: {calm_transition}")
    page.wait_for_function("() => document.querySelector('[data-archive-experience]').dataset.sectionTransition === 'false'", timeout=3200)
    require(
        page.locator("[data-archive-experience]").get_attribute("data-active-section") == "1",
        "Desktop paging was disabled by hover:none or reduced-motion",
    )
    target = page.locator("#signature-work").evaluate(
        "el => { let top = 0; for (let node = el; node; node = node.offsetParent) top += node.offsetTop; return top; }"
    )
    reduced_scroll = page.evaluate("scrollY")
    require(abs(reduced_scroll - target) < 4, f"Reduced-motion paging did not land exactly on the next section: scroll={reduced_scroll}, target={target}")
    context.close()
    return ["animated desktop paging under hover:none and reduced-motion"]


def desktop_calm_mode_replay_checks(browser) -> list[str]:
    checks = []
    for preference in ["auto", "quiet"]:
        context = browser_context(browser,
            viewport={"width": 1280, "height": 800},
            reduced_motion="reduce",
        )
        page = context.new_page()
        page.add_init_script(
            f"localStorage.clear(); localStorage.setItem('archive-effects', '{preference}');"
        )
        page.goto(f"{BASE_URL}/zh/")
        wait_for_opening(page)
        page.locator("[data-enter-archive]").click()
        page.wait_for_function("() => document.querySelector('[data-archive-experience]').dataset.state === 'entered'", timeout=2000)
        page.wait_for_timeout(1500)
        page.mouse.move(760, 360)
        page.wait_for_timeout(80)
        persistent_cursor = page.evaluate(
            """() => ({cursor: getComputedStyle(document.querySelector('[data-interaction-canvas]')).display,
              mode: document.querySelector('[data-interaction-canvas]').dataset.cursorMode,
              trailLifetime: Number(document.querySelector('[data-interaction-canvas]').dataset.cursorTrailLifetime),
              trailLimit: Number(document.querySelector('[data-interaction-canvas]').dataset.cursorTrailLimit),
              bloom: getComputedStyle(document.querySelector('.atmosphere__cursor-bloom')).display})"""
        )
        require(persistent_cursor["cursor"] != "none" and persistent_cursor["mode"] == "ring-trail" and persistent_cursor["bloom"] != "none",
                f"Ring-headed cursor light was disabled in {preference} mode: {persistent_cursor}")
        require(persistent_cursor["trailLifetime"] == 22 and persistent_cursor["trailLimit"] == 22,
                f"{preference} cursor trail length differs from Rich: {persistent_cursor}")

        runs = []
        for key in ["ArrowDown", "ArrowUp", "ArrowDown"]:
            page.keyboard.press(key)
            page.wait_for_function("() => document.querySelector('[data-archive-experience]').dataset.sectionTransition === 'true'", timeout=2000)
            state = page.locator("[data-section-portal]").evaluate(
                """el => ({run: Number(el.dataset.portalRun), playing: el.classList.contains('is-playing'),
                  running: el.getAnimations({subtree:true}).filter(animation => animation.playState === 'running').length,
                  profile: document.querySelector('[data-archive-experience]').dataset.transitionProfile})"""
            )
            require(state["run"] > (runs[-1] if runs else 0), f"{preference} did not create a fresh transition for {key}: {state}")
            require(state["playing"] and state["running"] >= 4 and state["profile"] == "quiet", f"{preference} calm transition is not visibly replaying: {state}")
            runs.append(state["run"])
            page.wait_for_function("() => document.querySelector('[data-archive-experience]').dataset.sectionTransition === 'false'", timeout=3200)

        clock_one = float(page.locator("[data-vortex-canvas]").get_attribute("data-rotation-clock") or "0")
        page.wait_for_timeout(520)
        clock_two = float(page.locator("[data-vortex-canvas]").get_attribute("data-rotation-clock") or "0")
        require(clock_two > clock_one, f"Black-hole vortex is not continuously rotating in {preference} mode")
        require(runs == sorted(set(runs)) and len(runs) == 3, f"{preference} transition runs were not unique: {runs}")
        page.locator('[data-section-target="archive-contact"]').click()
        page.wait_for_function("() => document.querySelector('[data-typewriter]').dataset.typewriterPhase === 'typing'", timeout=2200)
        typewriter_before = page.locator("[data-typewriter-text]").text_content()
        page.wait_for_timeout(480)
        typewriter_after = page.locator("[data-typewriter-text]").text_content()
        require(typewriter_before != typewriter_after,
                f"Typewriter did not run when the archive started directly in {preference} mode: before={typewriter_before!r}, after={typewriter_after!r}")
        checks.append(f"{preference} forward/backward/forward transition replay")
        checks.append(f"{preference} continuous black-hole rotation")
        checks.append(f"{preference} direct-entry typewriter loop")
        context.close()
    return checks


def desktop_explicit_rich_override_checks(browser) -> list[str]:
    context = browser_context(browser,
        viewport={"width": 1280, "height": 800},
        reduced_motion="reduce",
    )
    page = context.new_page()
    page.add_init_script(
        "localStorage.clear(); localStorage.setItem('archive-effects', 'rich');"
    )
    page.goto(f"{BASE_URL}/zh/")
    wait_for_opening(page)
    require(page.locator("[data-archive-experience]").get_attribute("data-quality") == "cinematic", "Explicit Rich was downgraded under the OS reduced-motion preference")
    require(page.locator("[data-archive-experience]").get_attribute("data-motion-policy") == "full", "Explicit Rich did not opt back into the full motion path")
    rich_particle_count = int(page.locator("[data-particle-field]").get_attribute("data-particle-count") or "0")
    require(rich_particle_count > 100, f"Explicit Rich did not retain its full particle field under reduced motion: {rich_particle_count}")

    page.locator("[data-enter-archive]").click()
    page.wait_for_timeout(1300)
    runs = []
    for key in ["ArrowDown", "ArrowUp", "ArrowDown"]:
        page.keyboard.press(key)
        page.wait_for_timeout(520)
        state = page.locator("[data-section-portal]").evaluate(
            """el => ({run: Number(el.dataset.portalRun), playing: el.classList.contains('is-playing'),
              opacity: Number(getComputedStyle(el).opacity),
              running: el.getAnimations({subtree:true}).filter(animation => animation.playState === 'running').length})"""
        )
        require(state["run"] > (runs[-1] if runs else 0), f"A fresh full transition instance was not created for {key}: {state}")
        require(state["playing"] and state["opacity"] >= .48 and state["running"] >= 3, f"Rich transition is invisible under reduced-motion for {key}: {state}")
        runs.append(state["run"])
        page.wait_for_timeout(1850)
    require(page.locator("[data-archive-experience]").get_attribute("data-active-section") == "1", "Forward/backward/forward keyboard replay did not settle on the expected section")
    context.close()
    return ["explicit Rich overrides OS reduced-motion", "keyboard forward/backward/forward creates three complete portal instances"]


def mobile_checks(browser) -> list[str]:
    context = browser_context(browser, viewport={"width": 390, "height": 844}, is_mobile=True)
    page = context.new_page()
    errors: list[str] = []
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.add_init_script("localStorage.clear()")
    page.goto(f"{BASE_URL}/zh/")
    wait_for_opening(page)
    page.locator("[data-enter-archive]").click()
    page.wait_for_timeout(1700)
    require(not page.locator("[data-section-progress]").is_visible(), "Desktop chapter indicator leaked onto mobile")
    require("mandatory" not in page.evaluate("getComputedStyle(document.documentElement).scrollSnapType"), "Mobile uses forced section snapping")
    require(page.evaluate("getComputedStyle(document.documentElement).scrollbarWidth") != "none", "Mobile natural-scroll scrollbar was hidden")
    mobile_margin = page.locator("#archive-overview").evaluate("el => el.getBoundingClientRect().left")
    require(mobile_margin >= 20, f"Mobile content safety margin is too small: {mobile_margin}")

    mobile_header = page.evaluate(
        """() => {
          const seal = document.querySelector('.archive-seal').getBoundingClientRect();
          const menu = document.querySelector('[data-menu-toggle]').getBoundingClientRect();
          const control = document.querySelector('[data-control-toggle]').getBoundingClientRect();
          return {sealWidth: seal.width, controlWidth: control.width,
                  menuCenter: (menu.left + menu.right) / 2, viewportCenter: innerWidth / 2};
        }"""
    )
    require(abs(mobile_header["sealWidth"] - mobile_header["controlWidth"]) < .5, f"Mobile ARCHIVE and CONTROL rails differ: {mobile_header}")
    require(abs(mobile_header["menuCenter"] - mobile_header["viewportCenter"]) < .5, f"Mobile primary-menu trigger is not centered: {mobile_header}")
    require(page.locator("[data-control-toggle] > span").last.text_content().strip() == "控制", "Mobile Chinese CONTROL trigger is not localized")
    open_control_center(page)
    control_panel = page.locator("[data-control-center]").evaluate(
        """el => { const rect = el.getBoundingClientRect(); return {
          left: rect.left, right: innerWidth - rect.right, width: rect.width,
          overflow: document.documentElement.scrollWidth - innerWidth,
          blur: getComputedStyle(el).backdropFilter,
          background: getComputedStyle(el).backgroundColor,
          backgroundImage: getComputedStyle(el).backgroundImage,
          shadow: getComputedStyle(el).boxShadow}; }"""
    )
    require(abs(control_panel["left"]) <= 1.5 and abs(control_panel["right"]) <= 1.5 and control_panel["overflow"] == 0, f"Mobile CONTROL is not a full-width overlay: {control_panel}")
    require(
        ("blur" in control_panel["blur"] or control_panel["background"] != "rgba(0, 0, 0, 0)" or control_panel["backgroundImage"] != "none" or control_panel["shadow"] != "none")
        and page.locator("[data-effects-toggle]").is_visible(),
        f"Mobile CONTROL is not readable or usable: {control_panel}",
    )
    page.screenshot(path=str(ARTIFACTS / "v04-mobile-control-center.png"))
    close_control_center(page)

    page.locator("[data-menu-toggle]").click()
    page.wait_for_timeout(500)
    menu = page.locator("[data-primary-nav]").evaluate(
        """el => ({
          height: el.getBoundingClientRect().height,
          backdrop: getComputedStyle(el).backdropFilter,
          background: getComputedStyle(el).backgroundImage,
          backgroundColor: getComputedStyle(el).backgroundColor,
          shadow: getComputedStyle(el).boxShadow,
          overflow: document.documentElement.scrollWidth - innerWidth
        })"""
    )
    require(menu["height"] >= 842, "Mobile menu does not cover the viewport")
    require(
        ("blur" in menu["backdrop"] and menu["backdrop"] != "none")
        or menu["background"] != "none"
        or menu["backgroundColor"] != "rgba(0, 0, 0, 0)"
        or menu["shadow"] != "none",
        f"Mobile menu lacks a readable protective surface: {menu}",
    )
    require(menu["overflow"] == 0, "Mobile menu causes horizontal overflow")
    page.screenshot(path=str(ARTIFACTS / "v03-mobile-menu.png"))
    require(not errors, f"Mobile console errors: {errors}")
    context.close()
    return ["mobile natural scrolling", "full-screen navigation overlay", "mobile centered header rails", "full-screen mobile CONTROL", "mobile overflow"]


with sync_playwright() as playwright:
    chrome = playwright.chromium.launch(
        headless=True,
        executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    )
    checks = desktop_checks(chrome) + desktop_continuous_paging_checks(chrome) + desktop_accessibility_paging_checks(chrome) + desktop_calm_mode_replay_checks(chrome) + desktop_explicit_rich_override_checks(chrome) + mobile_checks(chrome)
    chrome.close()
    print("PASS")
    for check in checks:
        print(f"- {check}")
