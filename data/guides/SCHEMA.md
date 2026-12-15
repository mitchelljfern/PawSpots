# Guide data format

Each file in `data/guides/` is one park guide. `tools/build-guides.py` renders
them into `guides/<slug>/index.html` plus the hub at `guides/index.html`.

Write for a phone screen and for every age: short sentences, plain words,
no jargon. Every fact must come from the official park page or a reliable
recent source; when sources disagree, say so in the text ("check before you go").

```jsonc
{
  "slug": "yosemite-national-park",          // folder name, lowercase, hyphens
  "name": "Yosemite National Park",
  "shortName": "Yosemite",
  "type": "national",                         // "national" | "state"
  "designation": "National Park",             // shown as a badge: National Park, National Seashore,
                                              // National Recreation Area, State Park, State Beach,
                                              // State Natural Reserve, State Historic Park ...
  "region": "Sierra Nevada",                  // the part of the state, shown on the card before the state
                                              // code: "Southern Utah", "Long Island", "Sierra Nevada" ...
  "states": ["California"],                   // full state names; more than one for parks that span states
  "visits": {                                 // optional. Annual visits, with where the number comes from
    "count": 4278413, "year": 2025,
    "approx": false,                          // true when the agency publishes a rounded estimate
    "rank": 5, "rankAmong": "national parks", // optional; only when the source ranks it
    "source": "NPS visitor use statistics",
    "url": "https://www.nps.gov/orgs/1207/03-13-26-2025-visitation-statsitics.htm"
  },
  "nearestTowns": ["Mariposa", "Oakhurst"],
  "tagline": "Huge views from paved paths — but almost no trails.",   // <= 70 chars, card subtitle
  "summary": "Two or three sentences, from a dog owner's point of view.",
  "score": 2,                                 // 1-5 dog-friendliness
  "scoreLabel": "Limited",                    // 1 Very limited, 2 Limited, 3 Moderate, 4 Good, 5 Excellent
  "verdict": "One sentence: should you bring the dog, and for what kind of trip?",

  "photo": {                                  // from the Unsplash search tool: pick a landscape,
    "id": "ndN00KmbJ1c",                      // iconic view of THIS park, no close-up faces
    "raw": "https://images.unsplash.com/photo-...?ixid=...&ixlib=rb-4.1.0",   // urls.raw exactly
    "alt": "El Capitan rising above a meadow in Yosemite Valley",
    "author": "Adam Kool",
    "authorUrl": "https://unsplash.com/@adamkool",
    "link": "https://unsplash.com/photos/el-capitan-in-yosemite-national-park-ndN00KmbJ1c"
  },
  // No Unsplash photo of the park? Use a free-licensed Wikimedia Commons file instead:
  // "raw" = the original upload.wikimedia.org/wikipedia/commons/... URL (pick one at least 1920 px wide),
  // "author", "authorUrl" (the author's page, or the file page), "link" (the file page),
  // "license" (e.g. "CC BY-SA 2.0", "Public domain") and "licenseUrl". The page credits author and licence.

  "glance": [                                 // exactly these six, in this order
    {"key": "trails",  "status": "no",   "note": "Paved paths and one meadow loop only"},
    {"key": "camping", "status": "yes",  "note": "Most drive-in campgrounds"},
    {"key": "lodging", "status": "no",   "note": "No pets in any in-park lodge"},
    {"key": "water",   "status": "some", "note": "Riverbanks reachable from paved paths"},
    {"key": "leash",   "status": "rule", "note": "6 ft max, at all times"},
    {"key": "fee",     "status": "info", "note": "No pet fee; $35 park entry per car"}
  ],
  // status: "yes" (green) | "some" (amber) | "no" (red) | "rule" | "info" (neutral)

  "allowed":    [{"name": "Paved paths in Yosemite Valley", "detail": "One or two sentences."}],
  "notAllowed": [{"name": "Every unpaved trail", "detail": "..."}],

  "hikes": [                                  // 2-6 real dog-legal walks; if none, leave []
    {"name": "Wawona Meadow Loop", "distance": "3.5 mi loop", "difficulty": "Easy",
     "surface": "Dirt road", "why": "Why it is good with a dog.", "maps": "Wawona Meadow Loop Trail, Yosemite"}
  ],                                          // maps = text for a Google Maps search
  "hangouts": [{"name": "Cook's Meadow", "why": "..."}],   // picnic spots, viewpoints, beaches, riverbanks

  "rules": ["Leash no longer than 6 feet, at all times.", "..."],   // 5-9 plain-language rules

  "barkRanger": {                             // optional. status: "yes" | "no" | "unknown"
    "status": "yes",                          // "yes" only if an official page says so; "no" for state
    "detail": "How it works here: where to pick up the pledge card, whether a tag is sold and where.",
    "url": "https://www.nps.gov/..."          // official program page, if there is one
  },                                          // parks unless the state runs its own version

  "stay": {
    "camping": [{"name": "Upper Pines Campground", "note": "Reserve on Recreation.gov; pets OK"}],
    "lodging": [{"name": "Tenaya at Yosemite (Fish Camp)", "note": "Pet rooms with a fee"}],
    "boarding": [{"name": "Tenaya at Yosemite kennel", "note": "Day boarding, reserve ahead"}]
  },

  "alternatives": [                           // optional but expected: 2-5 places near the park with looser
    {"name": "Dixie National Forest: Red Canyon", "distance": "20 min west of the entrance",   // dog rules
     "why": "What the dog can do there that it cannot do in the park.",
     "url": "https://www.fs.usda.gov/...",     // official page (preferred) ...
     "maps": "Red Canyon Visitor Center"}      // ... or text for a Google Maps search
  ],

  "seasons": [                                // level: "info" | "warn" | "danger"
    {"title": "Summer heat", "level": "warn", "detail": "..."}
  ],
  "wildlife": ["Black bears — store dog food in bear lockers, never in the car."],

  "tips": ["Park at X before 8 am; the lot fills.", "..."],   // optional: 3-6 practical tips that are
                                                              // not rules, hazards or packing items

  "checklist": ["Extra water and a bowl", "..."],   // 5-8 items, park-specific where possible

  "vets": [{"name": "Oakhurst Veterinary Hospital", "town": "Oakhurst"}],   // 1-3; name + town only

  "sources": [{"label": "NPS — Pets in Yosemite", "url": "https://www.nps.gov/yose/planyourvisit/pets.htm"}],
  "official": "https://www.nps.gov/yose/planyourvisit/pets.htm",   // the one link to check rules
  "verified": "October 2026"
}
```
