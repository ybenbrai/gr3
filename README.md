# Farm 3 walkthrough

Open `index.html` in Chrome (tested). Other recent browsers with WebGL 2 should work but are untested. No server, install or internet connection needed.

- `src/plan.js`: the building, traced from the floor plans. Walls, doors, rooms, roofs, trees, ducks. Edit this to change the layout.
- `src/build.js`: materials, walls, roofs, stairs, collision
- `src/props.js`: furniture, garden, cars, landscape
- `src/real.js`: weathering, reflections, contact shadows, skipping rooms that cannot be seen
- `src/roads.js`: public roads, village, cars, traffic
- `src/sites.js`: Farm 1 and Farm 2 as fenced building sites
- `src/life.js`: baked indoor light, people, rain, recorded sounds
- `src/play.js`: driving, talking, the Duck Attack arcade game
- `src/folk.js`: Youssef, Wajih, Hamza, Mark, the swimmer, the man in the kitchen, Cécile, MAO the duck man, and the rusty car
- `src/boss.js`: Fabien. How he finds his way, what he can see, and the chase
- `src/online.js`: other players
- `server/worker.js`, `wrangler.jsonc`: the online part, for Cloudflare
- `src/game.js`: movement, light, sound, map, tasks

## Playing together

The game runs alone when there is no server. To let everybody who opens the site meet, it has to run as a Cloudflare Worker, because static hosting alone cannot pass messages between players:

    npx wrangler deploy

The `name` in `wrangler.jsonc` must be the name of your Worker. Nothing is stored. The names people type are shown to every other visitor.

## Sources

- Layout: the three GR3 floor plans
- Footprint, public roads and village buildings: © OpenStreetMap contributors (ODbL). `assets/roads.js` is derived from it and is under the same licence. House heights and looks are estimates
- Car: Blender "Car Demo" by Mike Pan (CC0), simplified, without badges, and reshaped in `src/roads.js` into five bodies
- Roof and ground heights, garden and parking layout: Service public de Wallonie, LiDAR 2021-2022 and orthophotos from 2021 to 2026
- People and their movement: Microsoft Rocketbox avatars (MIT, © 2020 Microsoft). Some clothes, colours and hair were changed for this game
- Recorded sounds: OpenGameArt contributors (CC0)
- Materials, skies, leaves and some furniture: Poly Haven (CC0). Font: Caveat (OFL). Engine: three.js (MIT)

Indoor light in `assets/light.js` was calculated from the building in `src/plan.js`. If you move walls or windows, the light there will not follow until it is recalculated. The same goes for `assets/vis.js`, which lists the rooms visible from each spot.

## On a phone
Open the link and tap "Enter the farm". On iPhone, Share > Add to Home Screen gives you full screen.
