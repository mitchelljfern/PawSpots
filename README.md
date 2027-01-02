# PawSpots

A dashboard for finding dog-friendly places — restaurants, bars, coffee shops, hotels and stores — with clear indicators for whether dogs are welcome **inside and outside** or **on the patio only**.

Built mobile-first: a full-screen map with a slide-up list sheet on phones, and a split list/map layout on desktop (≥1024px).

## Running it

Live at **https://mitchelljfern.github.io/PawSpots/**, served from `main` by GitHub Pages.

Locally, `npm ci && npm run build`, then `node tests/preview-server.mjs` and open http://localhost:8899. Opening `index.html` directly also works.

It loads four things from CDNs at runtime, so the first load needs a network connection:

- [Leaflet](https://leafletjs.com/) 1.9.4 for the map (subresource-integrity pinned)
- [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster) 1.5.3 to group nearby pins (subresource-integrity pinned)
- OpenStreetMap raster tiles
- Bricolage Grotesque from Google Fonts

If the Leaflet CDN is unreachable, the map pane says so and the list view keeps working.

## One header for every page

The map, the guides, the community and the staff page share one header, menu, search box, account button and look:

- `tools/site-shell.mjs` holds the name, logo, menu and shared `<head>` lines. Pages carry `<!-- site:head -->` and `<!-- site:header map -->` marker pairs, and `npm run build` fills them in. **To change the name, logo or menu, edit that file and run the build**; never edit between the markers. (Page titles, link-preview tags and body copy still name the site themselves.)
- `site/site.css` holds the colours, type, header, chips, page headings and page-to-page transitions. Page stylesheets only add what is theirs.
- From 1024px the menu is tabs in the header; below that it floats at the bottom of the screen. `--navspace` is the room it needs, so anything pinned to the bottom should add it.
- The bar under the header (`.sitebar`) holds filters on the map and guides, topics in the community, and section links on a guide.

## What's in it

- **Map** — pannable Leaflet map that opens on every listed place. Pins are colour- and icon-coded: green fill for fully dog-friendly, pale blue for a heated, covered patio, white with a green outline for patio-only, and a larger amber paw for featured places. Each type has its own glyph (fork & knife, beer mug, coffee cup, hotel bed, storefront, shopping bag for malls and big shops, fire hydrant for dog parks, waves for beaches, a mountain for trails) on pins, filter chips, list cards and the detail view.
- **Grouped pins** — places close together merge into a circle with the number of places in it. Tapping a circle zooms to that area and splits it into smaller circles, down to single pins. Places at the same address fan out around the point. The counts follow the filters. If the grouping plugin can't load, every pin shows on its own.
- **Search** — autosuggest over every town with a listing, ZIP codes and named areas. Towns are keyed on name plus state; hand-written entries in `AREAS` are California unless they carry `st`. Selecting an area flies the map there and recalculates every distance. Keyboard-navigable (arrow keys, Enter, Escape).
- **Indoors chip** — a blue snowflake chip next to the type chips, for days when it is too hot to be outside. It shows places that let dogs in: cafes and taprooms, pet stores, malls and indoor dog parks. Hotels join the list only when the Hotels chip is also on, because every hotel would qualify.
- **Filters** — business type chips plus a panel for friendliness level, amenities, distance. The options are derived from the data, so a type or amenity nothing has is not offered. The active-filter count shows on the Filters button.
- **Most dog-friendly** — the amber-paw list of featured places, pinned above the main results. It shows the five nearest, with a "Show all" toggle for the rest; on the map, featured places keep their amber pin once zoomed in far enough to stand alone.
- **Amenity icons** — each amenity has its own colour and icon: water bowls blue, dog menu green, shade red, treats orange, off-leash teal, dog beds violet, fencing indigo, small-dog area pink, misters or fans sky blue, self-serve wash cyan, raw food amber. Each `.am-*` class sets three custom properties (`--am-fg`, `--am-bg`, `--am-br`) and every surface reads them, so a new amenity needs one CSS rule and one icon.
- **Detail view** — amenities grid, photo gallery, pet fee and limits for hotels, and a banner spelling out the dog policy. The wording follows the place type: patio-only for restaurants, off-leash for parks, dogs-welcome-inside for shops.
- **Photos** — 107 places have at least one real photo (171 in all). The first is the card thumbnail and the detail hero; places with several get a gallery, and tapping a thumbnail swaps the hero, its caption and its credit. Every photo carries its author and licence in the page, because most are CC BY or CC BY-SA and may only be published with the author credited. The striped placeholders remain everywhere else.
- **Link previews** — favicon, Apple touch icon and a 1200x630 social card, so links unfurl properly in iMessage, Slack, Facebook and X.
- **Park guides** — the Guides tab leads to per-park dog guides for the 25 most visited US national parks, the 25 most visited state parks and more of California's parks. See [Park guides](#park-guides).
- **Near me** — on arrival the page asks for the visitor's location. If they allow it and are within 60 miles of a listed place, the map frames them and their nearest places, and distances are measured from them. If they decline or are further away, the page stays on the whole-map view (with a short note when they're out of range). The locate button above the zoom control asks again.
- **Add photos** — every place page has an "Add photos" form for owners and photographers. Up to three photos are shrunk to 1600px JPEGs in the browser, then sent to **Netlify Forms** (form name `place-photos`) with the place, a credit name, an email and the permission they agreed to. Nothing is published automatically: check a submission, then add it like any other photo.
- **Newsletter** — a signup popup appears once per visitor, after 35 seconds or after they've opened two places, and never on top of another panel. Closing it snoozes it for 30 days; subscribing hides it for good. A link at the bottom of the list opens it any time. Signups go to **Netlify Forms** (form name `newsletter`: email, optional city/ZIP, and where they signed up). Form detection must be switched on under Forms in the Netlify dashboard for submissions to be accepted.
- **Accessibility** — labelled map pins, ARIA states on every control, focus trapping in modals, Escape-to-dismiss, and `prefers-reduced-motion` support.

## Park guides

`guides/` is a second surface: one page per national or state park saying where dogs can and cannot go, dog-legal walks, places to hang out, the rules in plain words, camping and lodging, seasons, wildlife, a packing checklist, nearby vets and the official source. The hub at `guides/index.html` has search, a national/state filter and a dog-friendliness sort. The header, menu and search box are the shared ones.

The pages are built for phones first: 17px base text with an "Aa" button that steps it up two sizes (remembered per device), 44px tap targets, a sticky jump bar between sections, status words next to every colour so nothing relies on colour alone, a packing checklist that remembers ticks, native share sheet, print styles, and `prefers-reduced-motion` support.

### Editing or adding a guide

Each guide is one JSON file in `data/guides/`; the format is documented in `data/guides/SCHEMA.md` and `yosemite-national-park.json` is the model. The HTML under `guides/<slug>/` and `sitemap.xml` are generated. Don't hand-edit them; edit the JSON and re-run:

```
python3 tools/build-guides.py
npm run build          # fills in the shared header
```

The builder validates every file (required fields, the six at-a-glance keys in order, a photo with credit) and fails loudly on a bad one. `guides/guides.css` and `guides/guides.js` are hand-written and shared by every page.

### Guide photos

Hero images, card thumbnails and the social-sharing card for each guide are hotlinked from [Unsplash](https://unsplash.com) at the sizes the page needs, which is what Unsplash asks for; nothing is downloaded. Each JSON `photo` block holds the `urls.raw` link plus the photographer's name and profile, and the page credits them under the hero. The guides hub uses `data/guides/hub-photo.json` for its own share image. Pick a photo of the park itself, landscape, at least 3000px wide. When Unsplash has no photo of the park, a guide can use a free-licensed Wikimedia Commons file instead: `raw` is the original `upload.wikimedia.org` URL, the block adds `license` and `licenseUrl`, the builder serves Wikimedia's standard thumbnail widths, and the page credits author, licence and the file page.

### Accuracy

Rules were researched in October to December 2026 from the official NPS and state park agency pages and recent third-party guides, by web search. Where sources disagree the text says so. Every page ends with the official pet-rules link and a "check before you go" box, because superintendents can close areas to dogs at any time. Fees and hotel pet policies are the least stable facts; treat them as "about" and confirm when booking.

## Accounts and community

Sign-in is [Netlify Identity](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/overview/). Members' saved spots, reviews, submissions, posts, comments and reports are stored in Netlify Blobs by one function, `netlify/functions/api.mjs`, served at `/api/*`. Both run on the site's existing Netlify plan.

- `account/` is the account menu, sign-in, profile and badges, saved spots, paw reviews, add a spot and suggest an edit, shared by every page. `account/identity.js` is the bundled Identity library: rebuild it with `npm run build:identity`.
- `community/` is the board. Starter posts are defined at the top of `community/community.js`. Photos are re-encoded in the browser to a 1280px JPEG, which also strips location metadata.
- `admin/` is the staff queue. Staff are members with the `admin` role, set in Netlify under Identity > the member > Edit. A role change applies at the next sign-in.
- **Held until staff approve:** new spots, edits, posts with a photo, and posts or reviews with a link. Approving a spot pays the points; adding it to the map is still a CSV change.
- **Paw score** is the average of members' 1 to 5 paws, shown from three reviews. A low score earns the same points as a high one, which FTC review rules require. Point values are in `standing()` and `reviewPoints()`; the wording is `EARN` in `account/account.js`.
- **Storage is one key per record**, never a shared list or counter, so simultaneous writes cannot overwrite each other. Deploy previews use a separate `pawspots-preview` store.
- Google ratings are linked, not stored: Google's terms do not allow keeping them or showing its data beside an OpenStreetMap map. The rating columns in the CSVs are ignored.

`npm test` runs the API against an in-memory store. `npm run build && node tests/preview-server.mjs` serves the site locally with a fake sign-in, because Identity only runs on a deploy.

## Data

All 6,831 places are real, imported from two CSVs in `data/`:

- `dogfriendly-california.csv` — 3,275 restaurants and bars, 1,261 hotels and campgrounds
- `petstores-dogparks.csv` — 692 dog parks, 121 beaches, 609 trails, 717 pet stores, 156 malls and big shops

Places added from regional research batches (Orange County, San Diego, the mountains and high desert, then Costa Mesa and Newport Beach, then Mammoth Lakes, Idyllwild and the Orange County cities around Costa Mesa, then the rest of Orange County, then Los Angeles County, then the rest of San Diego County, then Highway 1 from Ventura to Fort Bragg, then Lake Tahoe on both the Nevada and California sides, then Tahoma and the west shore, then Yosemite with the drives to it from Los Angeles and San Francisco, Oakland and Hayward included, then Chicago from Bridgeport to Wrigleyville and west to Humboldt Park, then Denver, Boulder, Longmont and Lyons, then Winter Park, Fraser, Tabernash, Granby and Grand Lake, then Silverthorne, Frisco, Dillon, Keystone and Georgetown, then Las Vegas with Summerlin, Henderson, North Las Vegas, Boulder City, Red Rock Canyon and Mount Charleston, then the Phoenix area with Scottsdale, Tempe, Mesa, Gilbert, Chandler, Glendale and the towns around them, then Dallas-Fort Worth with its suburbs from Denton to Arlington, then Houston with The Woodlands, Katy, Sugar Land, Clear Lake and Galveston, then Washington DC with Arlington, Alexandria, Falls Church, Tysons, Bethesda, Silver Spring and National Harbor, then New York City across all five boroughs, then Atlanta with its suburbs from Decatur and Stone Mountain to Marietta, Roswell, Alpharetta, Woodstock and Lawrenceville, then Philadelphia, then Miami with Miami Beach, Coral Gables, Key Biscayne, Doral, Aventura, Fort Lauderdale, Hollywood and the towns around them) have no Google rating and show "Not rated yet". Batches up to Orange County were geocoded with OpenStreetMap Nominatim; from Los Angeles County on, positions come from the open Overture Maps address and place data, which also flags businesses that have closed.

Beaches and trails go in `petstores-dogparks.csv` with Type `Beach` or `Trail`. They are on-leash unless the first Notes fragment is `Leash: off-leash`. Malls and big shops that take dogs use Type `Mall`, with `INDOORS…` or `Open-air…` in the Surface column; an indoor dog park also gets `INDOORS` there. Breweries and bars go in `dogfriendly-california.csv` with Type `Bar`.

### Rebuilding the data

`index.html` holds the places inline, between the `PLACES:START` and `PLACES:END` markers. Don't hand-edit that block — edit the CSVs and re-run:

```
python3 tools/import-places.py
```

The importer holds every mapping decision from CSV column to app field, so the reasoning is reviewable rather than buried in the data. Worth knowing:

- **Coordinates come from `tools/coordinates.json`, and they are approximate.** No geocoder was reachable from the build environment, so they were derived from the CSV street addresses by hand — close for well-known venues and identifiable streets, town-centre for the rest. Replace that file wholesale with real geocoder output before anyone navigates by this; the importer reads nothing else for position.
- **Friendliness is inferred.** California and Nevada food-safety rules keep pet dogs out of most indoor dining rooms (tasting rooms that serve no real food are exempt in California), and Chicago, Washington DC and Maryland do the same (patios are allowed where the business opts in; Virginia also lets breweries, wineries and distilleries take dogs inside), as does Maricopa County around Phoenix (patios only, reached from outside) and Texas (Health and Safety Code 437.025 lets a restaurant allow dogs on its patio), New York City (outdoor dining areas only, under Public Health Law 1352-e) and Georgia (rule 511-6-1: patios only, reached from outside, where the health department has approved it) and Philadelphia (city food rules keep pets out of indoor dining rooms) and Florida (Statute 509.233: outdoor tables only, where the city allows it and the restaurant has a permit), so restaurants and bars are patio-only unless a source says dogs go inside. Those rows must contain the word `INDOORS` in capitals in the seating column; the importer looks for exactly that. Most of these come from BringFido and other dog guides, not from the businesses, so the site tells people to ask first. Hotels, parks and shops are marked dogs-allowed-throughout.
- **Covered and heated patios** — a patio with a roof or enclosure and heat gets its own label, because it feels like indoors in winter. Those rows must contain `ALL-WEATHER` in capitals in the seating column. The "Inside or heated, covered patio" filter shows these together with the indoor places.
- **Misters or fans** — the badge appears when the seating or notes of a food place mention misters or fans.
- **"Partial" is not "Yes".** A partially shaded patio doesn't earn the shade badge — only an explicit Yes does.
- **Featured** — the amber paw list — means a real dog menu, or a dog park with the full kit: fenced, separate small-dog area, shade and water.
- **Notes are filtered.** Fragments where the spreadsheet talks about itself ("Rating shown is the Irvine location", "Listed on Google as…") are dropped; caveats a visitor would want ("verify before visiting", "seasonal") are kept.

### Photos

107 places have photos, and a place can have several: the first entry for it in the file is the main one, and the rest fill its gallery in file order. Sources, credits and licences live in `tools/photos.json`, keyed by a slug whose `place` must match a Name in the CSVs exactly — the importer fails loudly if it doesn't, so a renamed place can't silently lose its picture.

**The credits are load-bearing.** Most of these images are CC BY or CC BY-SA, which permit publication only with the author credited, so the credit travels with the photo into the page and renders under every hero. Don't strip it. `photos/ATTRIBUTIONS.txt` keeps the original notice as delivered.

To add or replace photos: drop the files in a directory, add entries to `tools/photos.json`, then

```
python3 tools/build-photos.py <source-dir>   # writes photos/<slug>.jpg + <slug>-thumb.jpg
python3 tools/import-places.py               # links them into index.html
```

`build-photos.py` exists because the originals average ~350 KB, which is silly for an 86px card thumbnail. It writes a 240x240 crop for cards and a version bounded to 1200x800 for the hero: 132 KB of thumbnails on first paint, with the heroes loaded only when a detail opens.

### Icons and the social card

`favicon.svg` is the source of truth for the icon. `og.png` is rendered from `tools/og-image.html`. Both rasterise via

```
node tools/build-assets.mjs        # writes og.png, apple-touch-icon.png, favicon-32.png
```

The `og:image` URL in `index.html` is absolute and points at `pawspots.netlify.app`. It has to be — a relative URL yields no preview at all. If the site moves, update the `og:*`, `twitter:*` and canonical tags together.

Photos beyond those ten are striped placeholders.

## Design source

`design/` holds the Claude Design handoff this was built from:

- `design/prototype/PawSpots.html` — the original prototype
- `design/chats/` — the design conversation that produced it
- `design/HANDOFF.md` — the handoff bundle's own README

The implementation is pixel-identical to the prototype across the mobile map, mobile sheet, mobile filters, desktop split view and desktop filters. The single intentional visual change is in the detail hero: the prototype's `.d-hero .ph:first-child` rule never matched, because the close button is the first child, which left an empty cell in the grid. That span is now anchored to the photo itself.
