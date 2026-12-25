# Change record - /emulator/ phone fit (2026-10-16)

## What this was

The wasm emulator on `/emulator/` worked on a phone but did not fit one: on a
393x852 viewport (iPhone 15) the page was 1642px tall, the calculator started
259px down and ended 180px below the fold, and the 10-row keypad was 32px per row.
The ask was to scale it for iPhone-15-class phones, make the tap targets bigger,
and stop it exceeding the screen.

## Files changed

    public/assets/numos-mobile-fit.css   NEW. The shadow-root patch (the widget's
                                         own mobile layout). Injected, never linked.
    public/assets/numos-loader.js        Injects that patch into the open shadow root
                                         once `numos-emulator` is defined.
    public/assets/site.css               Phone-fit knobs on the host element, plus the
                                         /emulator/ phone chrome (all scoped to
                                         max-width:640px + .page-emulator).
    public/emulator/index.html           `body` gains `page-emulator`, the hook the
                                         scoped phone rules key off.
    tools/emulator_mobile_fit.mjs  NEW.  Serves public/, renders 2 phone viewports +
                                       1 desktop control, screenshots each, prints the
                                       fit numbers. Re-run after any bundle update.
    reference/renders/*                  Screenshots + the raw measurement log.

Not touched: `public/emulator/numos/**` (generated from the firmware, content-hashed),
all other pages, and every rule above 640px.

## Why a patch file instead of editing the widget

The widget's stylesheet is inlined into `numos-component.<hash>.js` at package time
(`wasm/package.mjs:53,95`, AbsolutOS) and each emitted filename carries a hash of its
own bytes, so its rules cannot be reached from `site.css` and cannot be edited in
place. The patch is appended to the open shadow root, so it wins on equal specificity
by document order, and it reads its numbers from custom properties declared on the
host in `site.css` (custom properties inherit through a shadow boundary).

The patch header carries the bundle hash it was verified against
(`numos-component.fd33afe77241.js`) and the port note: on the next bundle rebuild
these rules fold into `wasm/numos-component.css` and both the patch file and the
injection in the loader are deleted.

## Measured, before and after (headless Chromium, dpr 3)

    iphone15 393x852                 before            after
      page height                    1642 px           1443 px (widget fits at 847)
      widget                         345x773 @ y=259   369x772 @ y=75, bottom 847
      canvas                         301x226 (0.94x)  320x240 (1.00x, crisp)
      keys                           62x32             67x44, 10 rows, 50 keys
      keypad in its box              n/a               fits exactly (0 hidden)
      nav                            89 px             38 px
      widget topbar                  60 px             hidden on phones
      page chrome above widget       259 px            75 px

    small-360 368x655                before            after
      widget bottom                  651 (fits)        640 (fits)
      keys                           60x32             60x32 (floor binds)
      mat scroll inside its box      n/a               60 px (~1.9 rows)

    desktop-1920 1920x1080           before            after
      canvas                         640x480 (2x)      640x480 (2x)  UNCHANGED
      keypad                         hidden, 20px face hidden, 20px face  UNCHANGED
      widget bottom                  788               788 (fits)

## The arithmetic, so the next person does not re-derive it

At a 393px viewport the display is 1:1 - a 320x240 canvas with 4px borders, plus a
21px context strip and ~15px of padding = 284px. Ten rows at 44px with 4px gaps is
476px. Together that is 760px before any chrome, and Safari's toolbar-visible viewport
on an iPhone 15 is roughly 745px (`svh`); even a zero-height page header does not make
44px rows fit. So the row height is the largest that fits, capped at the 44px target
and floored at 32px (which is the size they were before this change):

    row = clamp(32px, (100svh - 75px reserve - 302px widget-fixed - 36px gaps) / 10, 44px)

Measured result: 39.8px on a 393x852 viewport, i.e. 24% bigger targets and every row
visible. Two knobs flip the trade without touching structure:
`--numos-key-min` (the cap) and `--numos-key-floor` (where the mat starts scrolling
instead of shrinking). Pinning `--numos-key-min: 44px` with no ceiling gives 44px rows
and the page scrolls about 110px on a phone.

The `--numos-fixed: 302px` and `--numos-reserve: 75px` constants are measured, not
guessed. If either drifts the failure is benign: too large leaves a little dead space,
too small scrolls a few pixels.

## Two bugs this hit on the way, both worth remembering

- **A floor without a scroll container spills.** With `max-height` on the shell and a
  fixed 44px row floor, the grid put 440px of rows into a 302px box and the bottom
  rows painted over the page below. The mat now owns a scroll container
  (`overflow-y: auto` + `overscroll-behavior: contain`), so the floor can never spill.
- **A nowrap nav that overflows the device widens the layout viewport.** The first
  cut of the phone nav had `flex-wrap: nowrap` and content ~450px wide on a 393px
  phone; Chromium's mobile emulation reported `innerWidth: 435`, i.e. the whole page
  quietly zoomed out. Fixed by dropping the `/#` anchor links from this page's phone
  nav and keeping `overflow-x: auto` as the net. Any future mobile work here should
  assert `innerWidth === viewport width`, not just look at the screenshot.

## Decisions taken, and what they cost

- **The widget's own topbar is hidden on phones** (41px). On an iPhone it holds only
  "Restart" - Fullscreen is removed by the iOS rule below, and theme/controls/power are
  desk controls - and Start/Retry live in the stage overlay. The page keeps its own
  "Switch calculator theme" button in the side card.
- **The widget's status row and "Technical details" are hidden on phones.** The page
  already prints NumOS's status under the widget, and the storage controls are inert
  here because the page mounts the element with `persistence="disabled"`.
- **The site theme toggle leaves this page's phone nav** (the nav row is ~450px with
  it at 393px), so the brand, Apps and Back to Site stay on one line at 38px.
- **The widget's Fullscreen control is hidden on iOS only.** iOS Safari supports the
  Fullscreen API on iPad and not on iPhone (caniuse feature `fullscreen`, note 5), so
  on an iPhone `requestFullscreen()` rejects, the component raises
  `NumosUnsupportedBrowserError`, and `emulator/index.html` responds to `numos-error`
  by disabling the theme button. Desktop and Android keep the control.
- **SHIFT/ALPHA legends are NOT force-shown on touch.** They are hover-only in the
  bundle, so they are invisible on a phone - but at a 67px key they land at 5-7px and
  a vision pass on the render called them cluttered and low-contrast. Each key's
  aria-label still carries both legends. The exact rule to force them is in a comment
  at the bottom of the patch file.
- **No fullscreen mode was built** (the owner sacked it): no page-level immersive
  toggle, no safe-area work. On iOS, "fullscreen" would mean "fills the viewport with
  Safari's bars still there" anyway, and true fullscreen only comes from Add to Home
  Screen.

## Verification

    node tools/emulator_mobile_fit.mjs
      -> serves public/ itself on an ephemeral port (no external server to wedge)
      -> asserts, per device: patch applied, element state ready, widget bottom inside
         the viewport, canvas backing 320x240, canvas CSS scale, key count/rows/size,
         mat hidden-by, theme button still enabled

Results at the time of writing: iphone15 fits (bottom 847 of 852, 0px of mat hidden,
key scale 1.0); small-360 fits (bottom 640 of 655, 60px of mat hidden at the 32px
floor); desktop-1920 unchanged (2x canvas, keypad hidden, 20px face).

Screenshots: `reference/renders/emulator-{iphone15,small-360,desktop-1920}.png`,
raw numbers in `reference/renders/fit-run.log`.

**Not verified:** the iOS-only branch (the fullscreen-control hide) cannot be
exercised here - this machine's Chromium is not iOS, and the Playwright WebKit
install fails host-requirements validation. It is scoped with
`@supports (-webkit-touch-callout: none)`, which does not fire in Chromium (confirmed:
the control reports visible there). A real-iPhone look is the confirmation.

## Not done / next

1. Port the patch into `wasm/numos-component.css` on the next bundle rebuild, then
   delete `public/assets/numos-mobile-fit.css` and the injection in `numos-loader.js`.
2. Confirm on a real iPhone that the layout lands as measured, and that the row height
   reads as comfortably tappable with Safari's bars up (`svh` is stable by design, so
   the keys should not resize as the bars come and go).
3. Nothing was deployed. The tree also carries unpublished work from an earlier
   session (about/, contact/, privacy/, og-card.png, llms.txt, robots.txt,
   sitemap.xml); a deploy publishes those too.
