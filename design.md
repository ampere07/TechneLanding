
# Design: Techne

A locked design system for this app. Every component redesign reads this file before
emitting code. Do not regenerate per page. Extend or amend this file when the system needs to grow.

Amended 2026-11-04: site-wide corporate redesign, referencing rise.ph, mcbroad.com and getafix.ph for
structure and information density. Replaces the earlier monospaced, ruled look.

## Position
A carrier-neutral network operator explaining what it sells, plainly, to network engineers and IT buyers.
Facts, tables and specifications carry the page. Decoration has to explain something or it goes.

## Genre
modern-minimal

## Page structure
- Home: hero with a facts panel in its left column, service explorer, service finder, virtual comparison, locations, logos, reasons, process, FAQ, closing band
- Service pages: `ServiceLayout` header with the 3D hall, facts band, body sections, related services, closing band
- Index and company pages: pale title band, then ruled content
- Blog: a pale title band, then a grid of article cards. An article is a narrow reading column with pictures, captions and a plain numbered list. Articles live in `src/content/blog.ts`.
- Request a quote: service options left, selection summary right. No prices are shown. The button opens the contact form pre-filled from the selection.
- Contact us: details left, form right. The form sends through `api/contact.ts` and Resend. Setup is in `docs/contact-form-resend-setup.md`.

## Color
Anchored on the logo teal `#63b4b5` and logo grey, on deep navy. Tokens live in `tokens.css` and `src/index.css`.

| Token | Value | Use |
| --- | --- | --- |
| `paper` | `#ffffff` | Main surface |
| `paper-2` | `#f3f6f8` | Alternate bands, page title bands |
| `paper-3` | `#e6ecf0` | Hover on white buttons |
| `ink` / `navy` | `#0b2536` | Headings, navy bands, footer |
| `ink-2` | `#455a68` | Body text |
| `ink-3` | `#5f717d` | Small labels. Passes AA on `paper` and `paper-2` |
| `rule` / `rule-strong` | `#d8e0e6` / `#b4c1ca` | Dividers, control borders |
| `accent` | `#0e6b70` | Buttons, links, closing band |
| `accent-hover` | `#0a5559` | Hover |
| `teal-bright` | `#63b4b5` | Accents on navy only. Fails contrast on white |
| `focus` | `#1579a8` | Focus ring |

## Typography
Each kind of content has its own face. A page uses at most three, and every face has one job.

| Role | Face | Used for |
| --- | --- | --- |
| Display | Archivo 500 to 800 | Headings, the wordmark, headline figures such as the hero facts and About stats |
| Body | IBM Plex Sans 400 to 600 | Paragraphs, menus, buttons, forms, table text |
| Data | IBM Plex Mono 400 to 600 | Short technical values: key-fact bands, port speeds, capacities, spec and table values that start with a number, step numbers, years, 3D diagram labels |

- Use `font-display`, `font-body` and `font-data`. `font-data` runs at 0.92em because Plex Mono is wide.
- The blog is a "Coming soon" page for now. When articles return, give them a reading serif in place of the data face, so article pages stay at three families.
- `isDataValue()` in `src/content/format.ts` picks table values for the data face: they start with a digit, are 28 characters or fewer, and contain no long word.
- Sentences and names never use the data face. Eyebrows, labels and dates stay in the body face.
- Use `.heading-1`, `.heading-2`, `.heading-3`, `.lede`, `.body-copy`, `.eyebrow`.
- Numbers use tabular figures. Headings are never italic and never use a colored span for emphasis.
- Archivo is not on the Hallmark allowlist and is not a banned default. It was chosen for its industrial grotesque voice, the same family mcbroad.com uses for headings.

## 3D model
`src/three/FabricStage.ts` draws one axonometric scale model of an interconnection hall, shown through `FabricView`.

- It is the only 3D object on the service pages and the home page. Selecting a service highlights the part of the hall that service uses, so the model explains the product line. The System page has its own room, see below.
- On the desktop home page one shared model (`FabricJourney`) starts in the hero, travels down with the scroll, and lands in the services panel. Dropdowns then animate that same model. The stage is a native sticky element, so script never positions it during scrolling. It stays in the right column, and the facts live in the left column of the hero, so it never covers text or figures.
- Phones and tablets get a separate model in the hero and in the panel, because a pinned model would cover the text on a small screen.
- `focus` picks the highlighted service. `framing="focus"` moves the camera to it. `framing="full"` keeps the whole hall in frame, for page headers.
- Physical things are solid. Virtual services are translucent layers. Consulting is the whole hall drawn as a blueprint.
- No bloom, glow, particles or globes. Matte materials and soft shadows only.
- three.js loads on demand and pauses when off screen.
- Build sequence: on load the hall builds itself in about four seconds. The core cabinets go up first and the build spreads outward. Each shell rises, equipment slides in from bottom to top and its lights come on, then cable trays, fiber and the two virtual layers follow. Labels appear once it is built. It plays once per visit to a page.
- Reduced motion: the build plays in about two seconds with parts appearing in place and nothing moving. No sway, parallax, moving traffic or lifted layers. Scrolling and selecting are the visitor's own actions, so the trip and camera moves remain, with the swing cut to 30%.
- No WebGL: `FabricView` shows `src/assets/fabric-still.webp`.
- Regenerate the still images if the model changes.

## NOC Builds page
The page is called **NOC Builds** in the navigation (header and mobile menu) and in its search title, and the address stays `/system` so existing links keep working. `src/three/ControlRoom.ts` draws a network operations room: a wall of four wide TVs (two across, two high), a curved desk with five monitors and a tablet. Each screen is one tool Techne deploys and supports, with its explanation in `src/content/system.ts`.

- The room fills the window from the header down, full width at every width, phones included, with no title band or closing band. The heading sits over the room's ceiling and a dark list sits under it (below). The footer is hidden on this page only, in `PageFooter` in `src/App.tsx`. The heading's title is the page's `h1`, and a list of the screens as buttons only shows while the keyboard is on it.
- The words are in `COMMAND_CENTER` in `src/content/system.ts`: a green eyebrow with a dot ("Where every heartbeat of the network matters"), the title "Command Center", a two-sentence intro and four tags, then under the room "Systems on watch" (nine tools, numbered, name left in capitals and what it does right) and one closing line. The eyebrow, tags, list names and numbers are in the data face in capitals with wide tracking: a deliberate exception to the rule that labels stay in the body face, because this page is drawn as an operations console. The green is `#46d39a` and appears only here (the page text, and the first clock in the room).
- The heading sits on a black wash (72% at the top, fading to nothing) so it reads over a lit ceiling and the ceiling lights. The camera is framed so the clocks start 16px below the heading: the page measures the heading's height and passes it to the room (`topInset`), and the room moves the picture down by the difference (`headroom` in `ControlRoom.ts`, never more than a third of the stage). On a window shorter than 640px the intro and tags are dropped, so the room keeps its space.
- Under the room the page is a dark band (`#0c0f11` in both themes, like the room). Its top 6rem fades up over the floor so the room runs into it, and it lets pointer events through there. The list is two columns, filled across, so 01 and 02 are on the first row. Every row of the list, in all three layouts, is a button: pressing it zooms the room to that tool's screen and opens its panel, exactly as clicking the screen does (`screen` on each row of `COMMAND_CENTER.watch`; a test checks every row points at a real screen, and no two at the same one). Rows highlight on hover and show a green focus ring. While the walk is still playing, and while a screen is chosen (on a phone and at 1024px and up, where the list fades out), the list is `visibility: hidden`, so invisible rows never catch a click meant for the room. On a tablet the list stays under the room, so pressing a row also scrolls the page back to the top (instantly with reduced motion) to show the zoom.
- A phone (below 768px) is one screen with no scrolling: the page is exactly the window below the header (at least 36.5rem), the room fills it, and the list stands over the room's floor at the bottom instead of under it, with a 2.5rem fade. Each item is two lines there (the name, then what it does). The room is framed between the heading and the list: `headroom` moves the picture up as well as down, so the clocks start 16px under the heading and the floor below the desk is where the list goes. A phone drops the tags, and under 820px tall also the closing line, to leave the room its space; under 700px tall the intro goes too. The list fades in with the heading when the walk ends (at every width, not before), so the two always appear together. When a screen is chosen the list fades out and the room has the whole window, as before. A phone shorter than about 650px scrolls a little, because the room, heading and list need that much. From 768px up the list is a band under the room, as above.
- On a desktop (1024px and up) the list is split in two and stands at the left and right of the room, so the page is exactly one screen and does not scroll: items 01 to 04 with the title "Systems on watch" on the left, 05 to 09 and the closing line on the right. Each is a card (`#0c0f11` at 85%, hairline border, 4px radius, 19vw wide between 11rem and 22rem) whose top is level with the clocks: the page sets `--heading-bottom` from the heading's measured height, and the cards start 1rem below it. They fade in with the heading and out while a screen is chosen, like it, since the explanation panel takes that place. The band under the room does not exist at this width. The room has a fixed height under the heading, so a window under 820px tall drops the closing line and one under 760px tall also drops what each system does (names only): the right card has five rows, and with both it would run off the bottom of a 768px window.
- Over the video wall a black bar holds four clocks: Manila (the operators' own, in green), Tokyo, UTC and Los Angeles, from the visitor's clock and `Intl`. It is one texture painted once a second, only when the room is in view and the camera is still. It looks the same in light and dark. The bar is as wide as the wall (`WALL_W`, 6.25m), and the ceiling is 4.3m so it fits under it.
- The desk has five monitors in an arc (0.22 radians apart, on a desk arc 0.69 radians either side of center, `DESK_HALF_ARC`), each one screen on its own stand with its own keyboard and mouse: device status, configuration backup, Protective DNS, virtual machines and PPPoE sessions, left to right. The tablet stays in the middle with the alerts. The wall has four TVs, each wide (about 2.5 to 1, 3m by 1.18m, with its picture drawn 1097 by 432), showing the network map, traffic graphs, flow analytics and latency, so the room has ten screens and each of the nine "Systems on watch" rows has its own. The virtual machines monitor is the one screen with no row. Two screens, subscriber QoS and the speed test, were dropped from the wall (and their painters deleted) when it went from six TVs to four, because the list does not name them; swapping a screen in or out is a change to `SYSTEM_SCREENS`, a painter in `systemScreens.ts` and the count in `tests/system.test.ts`. The wall's pictures are drawn with words 1.3 times larger (`T` in `systemScreens.ts`), because a wide TV is shown smaller on the screen than a monitor is, and the words would otherwise be too small to read when it is chosen.
- The heading hides while a screen is chosen. The explanation panel stands directly to the right of the chosen screen on wide stages (1024px and up), top-aligned with it, and appears once the camera arrives. The panel is 25rem wide (`PANEL`); it is level with the screen's top, unless it is longer than the room below that, and then it moves up to fit (`fit` in `FocusRect`). The three five-bullet ones (Protective DNS, Proxmox VE and PPPoE) fit a 900px-tall window; in a shorter one the panel scrolls inside itself. The camera frames the screen and the panel as one group, centered on the stage (`PANEL` in `src/content/system.ts`). Narrower stages put the panel directly below the chosen screen instead. The camera frames the screen, a 16px gap and the panel as one group, centered on the stage: the page measures the panel's height and passes it to the camera, and the screen takes whatever height is left (never more than 40% of the stage).
- Opening the page plays a walk in through the open door in the front wall, from the doorway to the desk, in about four seconds with a small footstep dip and sway. The heading appears once the walk ends, so the monitors come first. With reduced motion the walk is 1.4 seconds with no footsteps. The data on the monitors keeps moving during the walk.
- The title is centered at the top of the room, in capitals, large (3rem on a phone, 5rem on a wide screen), in Montserrat Extra Bold (the same bundled face as the AS number title on the home page, so it adds no download), with a soft shadow for legibility.
- Choosing a screen, in the room or from that list, moves the camera in front of it (900ms, eased) and opens a panel with what it shows. Escape or the close button goes back to the whole room.
- Once the camera arrives at a screen, everything but that screen blurs (9px, eased in over 450ms, instant with reduced motion). The room is drawn whole once and copied under a CSS blur, and after that each frame draws only the chosen screen, sharp, on a transparent background. Choosing another screen or going back unblurs first.
- The only things that move by themselves are the drawn picture on the tablet (alerts), the clocks over the wall and the screenshots on monitors that have more than one (the carousel, below). Nothing else rotates by itself (see Banned). The camera, chairs and desk never sway or idle. The drawn data is simulated, so it has no readable figures and no "live" label on a screen, and the panel of a drawn screen says "An illustration of the tool, not live data" while the panel of a screen with screenshots says "Screenshots with sample data". (The heading's intro and the list say "live monitoring" and "Live topology": that is the supplied copy, and it describes the service, not the picture.)
- Screenshot carousel: a monitor with more than one screenshot moves to its next every 6 seconds (`SLIDE_MS` in `ControlRoom.ts`), the old picture fading out over the new one in 0.4 seconds, in the room and while the monitor is chosen, where the panel's "n / N" follows it. Each monitor has its own timer, spread over one interval after a 3-second wait, and at most one changes per frame, so their pictures are never sent to the graphics card together. The timers stop while the camera moves, the theme fades, the tab is hidden or the room is scrolled out of sight, and start again, spread out, afterwards. While a monitor is chosen only it moves, since the rest are behind the blur. The previous and next buttons still work and start that monitor's timer over. With reduced motion nothing advances by itself and only the buttons change the screenshot.
- Reduced motion: the data moves in steps every two seconds instead of continuously, and the camera move is shortened to 450ms, not cut, because choosing a screen is the visitor's own action. If the window resizes mid-move, the move carries on to the new framing.
- Smoothness is a requirement. Shadows are drawn once (nothing that casts one moves), the pixel density is capped at 1.5, and a frame is only drawn when something changed: the camera moved, the pointer changed what is hovered, or the data moved on. The cost that matters is sending a picture to the graphics card (3 to 5ms each, whatever its size), so it is rationed:
  - Every 80ms at most two monitors repaint, taken in turn, never all at once.
  - In the room the monitors are painted small (0.65 to 0.8 scale). Only the one selected gets the full 1.3 scale picture, made when it is chosen and dropped when it is left.
  - The data stands still while the camera moves and while the theme fades, and monitors behind the blur are not updated.
  - The shaders are compiled before the walk starts, and a theme change swaps one monitor's picture per frame, from a half-size snapshot, instead of all ten in one.
  - A device whose frames average over 40ms drops to a pixel density of 1, one repaint per step and a third of the data rate, for the rest of the visit.
- The room follows the site theme live (`subscribeTheme`). In light mode the monitors show light pictures and the ceiling lights are on. In dark mode the monitors show dark pictures and the six ceiling lights, the sun and the sky go out, so the only light in the room is what the screens throw (`spill` and `wallGlow` in `ControlRoom.ts`). Changing theme is never a cut: the lights fade over 0.9 seconds (0.25 with reduced motion) while each monitor's old picture fades out over the new one.
- Matte materials, soft shadows, no bloom or glow. The drawn pictures are painted in `src/three/systemScreens.ts`: the frame and labels once, and only the moving parts again, only as often as that kind of screen changes. The simulated numbers come from `src/three/screenData.ts`. Every kind still has its painter: it is what a monitor shows for the moment before its screenshot has loaded, if it fails to, and for the tablet, which has none.
- Nine of the ten monitors show screenshots of the real tools (`images` on a screen in `SYSTEM_SCREENS`). They are Techne's own, supplied in `techne-systems/` and converted to 1400px-wide WebP in `public/noc-builds/` (about 3 MB in all, light and dark), named `map-1.webp`, `map-2.webp` and so on: Weathermap 9, Cacti 2, Akvorado 2, SmokePing 2, LibreNMS 4, Oxidized 2 (the device list and a config diff) Protective DNS 5 (the PDNS Portal dashboard, blocklist and import history, and the block page a blocked site shows), Proxmox VE 1 (the datacenter summary, `vms-1.webp`) and PPPoE monitoring 4 (`pppoe-1.webp` to `pppoe-4.webp`: the dashboard, the duplicates view, the top consumers and one customer's history). The Cacti pair are the two RRD graph screenshots, since none of the supplied files is Cacti-branded. Telegram has none yet; a screenshot added later is a file in `public/noc-builds/` and one entry in `images`, and `tests/system.test.ts` checks that every path has a file.
  - A screenshot is drawn whole and centered, never cropped, so a wide TV gets bars at its sides, in the colour of the screenshot's left edge so they read as its background. A monitor shows its first screenshot, and the panel has previous and next buttons with "n / N" when a screen has more than one; the monitor stays on the one it was left on.
  - The first screenshots load while the page opens and the walk waits for them, for up to 2.5 seconds. The next and previous ones are loaded ahead, and the old picture stays up while a new one loads. Every screenshot has a light and a dark picture (`map-1.webp` and `map-1-dark.webp`), and a monitor shows the one that matches the site theme, swapping when the theme changes; the other theme's first screenshot is loaded as soon as the first is ready, so the swap is immediate. The tools were captured in one theme (Akvorado and Protective DNS in dark, the rest in light), so the other picture is made by flipping lightness in OKLab, where greys swap and saturated chart colours stay bright. They are not captures of the tools' own themes.
  - The screenshots come from a live network, so they were edited before use: every client, carrier and site name, hostname (`vitm-cor1` became `nova-cor1`), subscriber username, MAC address and customer-facing IP was replaced with an invented one, in the tool's own font. The Oxidized screenshots also have random timestamps (including the cells that said "never" or "unknown"), "days ago" ages, commit hash and software id, and the config diff's own lines (actions, ports, VLAN ids, interface names, hunk line numbers) are invented. The same real name always becomes the same invented name, across all 31 images. Names of real companies and networks were replaced too: the peers in the Akvorado table (with their AS numbers, now private-range numbers), the domains in the DNS dashboard, and the Google, Meta, Cloudflare, Quad9 and BBIX labels in the maps, SmokePing and Cacti (their DNS addresses became other addresses of the same length). A word that names a tool or a standard (LibreNMS, RADIUS, RouterOS, hardware model names) was kept. The nine Weathermap images also have mock numbers: every load percentage and traffic rate is random but stays in its link's colour band (a blue link is still 0 to 10%), a rate that sits beside a percentage on a 10G link follows it, dBm values keep their order, "Created" dates are random, and a 0 stays 0. The words DWDM, WDM, Spine, Lane, Line and Techne were removed from every image (`nova-dwdm1` and `ridg-wdm1` became `nova-mux1` and `ridg-mux1`, the Cacti `DWDM1` graphs became `MUX1`, "Skyline" became "Skypeak", "lines" in the map legend and the Oxidized diff summary became "links" and "rows", "Techne Core Network v2" became "Core Network v2", and two node labels that only said Techne were erased), and the legend thresholds on the service-path map were kept as the tool's own. The four PDNS Portal images (`dns-2` to `dns-5`) were redone the same way: every blocked domain, ticket and reference number, the username, the imported file's name and the brand were replaced with invented ones, dates are all moved by one fixed amount (so their order and "Last 14 days" still hold) with new times, and counts are scaled by one factor and keep their digit count (the category counts still add up to the blocked total). On the block page the address and the footer name were replaced. The Proxmox screenshot has the `culi` site prefix, the guest ids, the cluster name, the node addresses, the memory and storage figures and the uptimes replaced (the guest names are the tools' own, such as `librenms1`, so they were kept apart from `pppoe-insight`). The four PPPoE screenshots have every subscriber username (with its plan prefix), MAC address, assigned address, uptime, router name (`byb-ac1` became `bng-ac1`), router address, session count and share, poll time and usage figure replaced with invented ones; the totals still add up (the six routers' sessions sum to the Active count) and the same subscriber is the same invented name in every picture. The portal's own labels, the category names (such as Illegal Gambling) and the Commission's wording on the block page were kept. Graph shapes in the other tools are unchanged: they identify nobody. The unedited originals stay in `techne-systems/`, which is not part of the site and must not be committed or deployed; a new screenshot gets the same treatment before it goes in `public/noc-builds/`.
- The explanation beside each screen is Techne's own copy, supplied for this page and kept as written: the tool as the eyebrow, a heading, one summary and three bullets (five for Protective DNS and for Proxmox VE). The tools are Weathermap, Cacti, Akvorado, SmokePing, LibreNMS, Oxidized, PDNS, Proxmox VE and Telegram network alerts. Do not add metrics of our own.
- No WebGL: the stage is replaced by a visible list of the screens, which opens the same panel.

## Motion
Motion explains order and arrival. It is not decoration.

- The 3D hall carries the main motion on the home page, see above.
- Home page: the hero text eases in as the hall builds. Each content block fades up once, 18px, when it first scrolls into view. Use `<Reveal>`, never hand-written variants.
- Sequences that mean something may stagger: finder rows, the four process steps with their connecting line, the reasons. One stagger per section, in steps of 0.06 to 0.18 seconds.
- Dropdowns open by height, and FAQ items open with `::details-content` where supported. The location pin pulses three times after it first appears, then rests.
- Not used: counting-up figures, parallax, looping or scroll-linked effects on content, bounce or overshoot.
- Reveals play once. Nothing is hidden by default for longer than its own fade.
- UI transitions change color only, at 160ms. Link arrows nudge 3px on hover.
- Reduced motion: `MotionConfig reducedMotion="user"` removes every lift and the line draw, leaving gentle fades. The pin pulse and the dropdown height tween are switched off.
- Never reveal the sticky 3D panel or its column, because the scroll journey measures their position.

## Components
- Nav: utility bar, sticky main bar, full-width mega menu grouped by service type
- Footer: navy, four columns
- Buttons: `btn-primary`, `btn-secondary` on light, `btn-on-navy`, `btn-outline-on-navy` on dark
- Tables: `.data-table`. Wide tables stack into labelled blocks on phones. Never hide a column behind sideways scrolling.
- Service data: `src/content/site.ts` is the single source for names, descriptions, facts and locations

## Contact form
- Six fields, all required: name, work email, company name, contact number, subject, message. Labels sit above inputs.
- The server validates every field and returns a message per field. The form shows each under its field, sets `aria-invalid`, and moves focus to the first one.
- Errors use `--color-danger` with a bordered box and an icon. Never a side stripe, and never colour alone.
- Success replaces the form with a status panel and moves focus to its heading. The form does not reset until the person chooses to send another message.
- Errors that are not about a field (rate limit, server, network) show a banner that points to the email address and phone number.
- A hidden trap field named `hp_check` catches bots. Never rename it to something browsers autofill, such as `website` or `url`.
- Mail settings are server-only. Nothing in `api/` may be imported by `src/`, and no setting may start with `VITE_`.

## Copy
- Plain, specific sentences. Name the feature and who it is for.
- No em dashes. No "unmatched", "seamless", "future-proof", "world-class" or "next-gen".
- Never invent metrics, testimonials, client names or people. Use only figures the business has supplied.

## Banned on this project
- Monospaced uppercase labels and tick-mark eyebrows
- Decorative numbering such as 01, 02, 03. Numbers appear only for real sequences.
- Fake status widgets such as a pulsing "Live" dot
- Marquees and auto-rotating content, except the screenshot carousel on the NOC Builds monitors (see that page): the visitor asked for it, it is a slow crossfade between real screenshots, and it stops for reduced motion
- Glowing stock-style imagery
- Gradient text, pill badges, `rounded-2xl` cards, drop-shadow hover effects

## Shape
4px cards, 3px buttons and inputs. Sections are separated by background bands and hairlines.
