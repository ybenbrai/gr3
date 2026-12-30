# Farm 3 walkthrough

Open `index.html` in Chrome (tested). Other recent browsers with WebGL 2 should work but are untested. No server, install or internet connection needed.

- `src/plan.js`: the building, traced from the floor plans. Walls, doors, rooms, roofs, trees, ducks. Edit this to change the layout.
- `src/build.js`: materials, walls, roofs, stairs, collision
- `src/props.js`: furniture, garden, cars, landscape
- `src/sunlight.js`: the three shadow maps of the sun, haze, sun shafts
- `src/upscale.js`: draws fewer pixels when the graphics chip is too slow, enlarges the picture, prepares all shaders while the game loads, and draws the shapes first, so that nothing hidden is painted
- `src/lod.js`: simple versions of furniture and cars for far away, and one shape from many things that look the same (`gather()`), for fewer draw calls
- `src/ground.js`: the ground (grass, earth, pavers, asphalt and gravel mixed by height) and the grass blades
- `src/grow.js`: grows the trees and bushes, and moves them: wind, pushes, falling leaves, footprints in the grass
- `src/trees.js`: far trees are one flat picture, baked from the real tree on 16 sides with its colour, surface direction and depth, so that it gets the same light. Between two distances both versions are blended; only the distance counts, never the time
- `src/windows.js`: the rooms behind the village windows, and the light in the pool
- `src/real.js`: weathering, reflections, contact shadows, skipping rooms that cannot be seen
- `src/roads.js`: public roads, village, cars, traffic
- `src/farmplans.js`: the plans of Farm 1 and Farm 2 as numbers; `src/farms.js`: builds them and decides what is drawn from how far
- `src/llnplans.js`: the plans of LLN 1 and LLN 2 in Louvain-la-Neuve, 4 km east of the farms in the game; `src/lln.js`: the land, roads, car parks and motorway round them
- `src/life.js`: baked indoor light, people, rain, recorded sounds
- `src/relief.js`: depth in stones, bricks and tiles, reflections of what is on the screen, water, lamp light at night
- `src/music.js`: music for the time of day, the games and Fabien, with crossfades (tracks: `assets/*.mp3`, streamed when needed)
- `src/mood.js`: dust in the evening sun, fireflies, birds, lightning
- `tools/trees/`: makes `assets/leaves.js`: pictures of twigs, bed plants and lawn. `twigs.py` makes the twigs of the trees
- `tools/models.mjs`: makes `assets/more.js`: furniture, plants and small objects from Poly Haven models (CC0)
- `src/furniture.js`: desks, office chairs, kitchens, toilets, bikes, arcade cabinets, and the pictures and clocks on the walls of Farm 3
- `tools/free.py` gets the free models of the office chair, toilet, tap, sofa, bin, mouse, bike, clock and pictures. `tools/models2.mjs` makes `assets/more2.js` from them
- `tools/sky.py`: makes `assets/sky.js` from Poly Haven skies (CC0)
- `tools/voices.py`: makes `assets/voices.js`: every spoken line, in English with a French accent
- `src/play.js`: driving, talking, the Duck Attack arcade game
- `src/arcade.js`: the games in the gaming rooms: Invoice Snake, Bug Breaker, table football, and which machine plays what
- `src/garage.js`: the car yards of Farm 1 and 2: fences, chargers with cables, wrecks
- `src/shuttle.js`: fast travel, and the Odoo shuttle bus with its passengers
- `index.html`, `assets/load1.webp` to `load3f.webp`: the loading screen; the files with an f hold only the person, so they can drift apart from the background
- `src/people.js`: colleagues strolling around every office, their panic when somebody shoots, blood and bodies, and Wajih with his coffee and his fist
- `src/folk.js`: Youssef, Wajih, Hamza, Mark, the swimmer, the man in the kitchen, Cécile, MAO the duck man, and the rusty car
- `src/boss.js`: Fabien. How he finds his way, what he can see, and the chase
- `src/online.js`: other players, riding along in their cars
- `src/report.js`: Ctrl + H saves a picture with your marks and text as a PNG in the download folder. `python3 tools/report.py` prints the place and the marked objects
- `tools/profile.mjs`: finds what costs the most time. `node tools/profile.mjs` measures 4 fixed places, `node tools/profile.mjs report.png` the place of a Ctrl + H report, and `--compare work/profile/<run>.json` shows the change since an earlier run. Close the game first. It needs Google Chrome and playwright-core. The other options are at the top of the file
- `tools/bench.mjs`: compares two versions of the game with a fixed clock and the same chance every time: 12 places and a walk that looks for hitches. `node tools/bench.mjs --dir <old copy> --label old`, then `node tools/bench.mjs --compare old`. The options are at the top of the file
- `src/save.js`: keeps your day (tasks, ducks, place, time) in the browser, so that a refresh does not reset it
- `src/guns.js`: guns, for players only
- `src/chat.js`: chat, whispers (`/whisper`, `/r`), scoreboard, the "What's new" screen (change `NEWS` to show it again)
- `src/games.js`: duck hunt race, Fabien mode, car race. `src/referee.js` holds the rules and also runs on the server, `src/gamedata.js` the duck places and the lap
- `server/worker.js`, `wrangler.jsonc`: the online part, for Cloudflare
- `src/game.js`: movement, light, sound, map, tasks

## Playing together

The game runs alone when there is no server. To let everybody who opens the site meet, it has to run as a Cloudflare Worker, because static hosting alone cannot pass messages between players:

    npx wrangler deploy

The `name` in `wrangler.jsonc` must be the name of your Worker. Nothing is stored. The names people type are shown to every other visitor.

Text chat works only online. Everybody who is online can read it, and the server does not store it.

## Graphics levels

Pause menu > Graphics. The game looks for the best sharpness that still gives 60 frames a second. "Auto" may also lower the level when that is not enough. The levels are in the table `QL` in `src/game.js`.

The surface textures in `assets/tex.js`, `tex2.js` and `tex3.js` are KTX2 files: colour, normals, and one picture with shade, roughness and height. `tools/surfaces.py` makes them from the scans listed in `tools/surfaces.json`. There are three files because Cloudflare takes at most 25 MB each.

## Sources

- Layout: the three GR3 floor plans
- Footprint, public roads and village buildings: © OpenStreetMap contributors (ODbL). `assets/roads.js` and `assets/lln.js` are derived from it and are under the same licence. House heights and looks are estimates
- Car: Blender "Car Demo" by Mike Pan (CC0), simplified, without badges, and reshaped in `src/roads.js` into five bodies
- Roof and ground heights, garden and parking layout: Service public de Wallonie, LiDAR 2021-2022 and orthophotos from 2021 to 2026
- People and their movement: Microsoft Rocketbox avatars (MIT, © 2020 Microsoft). Some clothes, colours and hair were changed for this game
- Recorded sounds: OpenGameArt contributors (CC0)
- Music (`assets/*.mp3`): supplied for this game by a contributor who has the rights to publish it. It is not under one of the free licences in this list
- Voices (`assets/voices.js`, itself CC BY-SA 4.0): made with Piper from Pierre and Jessica (UPMC / MaryTTS, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) and SIWIS (University of Edinburgh, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Changed: they read English, at other pitches
- Materials, skies, trees, plants, furniture and small objects: Poly Haven (CC0). Lawn: ambientCG (CC0). Font: Caveat (OFL). Engine: three.js (MIT). Texture decoder: Basis Universal (Apache 2.0). Mesh simplifier: meshoptimizer (MIT). Twigs of the trees: ez-tree (MIT, copyright (c) 2024 Daniel Greenheck)
- Office chair, sofa, waste bin, wall clock and wall pictures: Amazon Berkeley Objects, © Amazon.com, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: fewer triangles, smaller pictures, other colours
- From Sketchfab, all [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and changed (fewer triangles, other sizes and colours): toilet ["LEVYORKCARE"](https://sketchfab.com/3d-models/7ea7b60be1a0412b87d330148229b932) by audriusm, ["Computer Mouse"](https://sketchfab.com/3d-models/836aa5c61155474fba05ec15a8a29410) by pmm, ["family bike"](https://sketchfab.com/3d-models/692d4d1536f647acb6c7f652a99ecca7) by kreems, tap ["Grohe G-36265000"](https://sketchfab.com/3d-models/d265074377ae48f0bbe1b97e206ec80f) by trendforward

Indoor light in `assets/light.js` was calculated from the building in `src/plan.js`. If you move walls or windows, the light there will not follow until it is recalculated. The same goes for `assets/vis.js`, which lists the rooms visible from each spot.

## On a phone
Open the link and tap "Enter the farm". On iPhone, Share > Add to Home Screen gives you full screen.
