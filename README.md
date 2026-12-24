# Farm 3 walkthrough

Open `index.html` in Chrome (tested). Other recent browsers with WebGL 2 should work but are untested. No server, install or internet connection needed.

- `src/plan.js`: the building, traced from the floor plans. Walls, doors, rooms, roofs, trees, ducks. Edit this to change the layout.
- `src/build.js`: materials, walls, roofs, stairs, collision
- `src/props.js`: furniture, garden, cars, landscape
- `src/game.js`: movement, light, sound, map, tasks

## Sources

- Layout: the three GR3 floor plans
- Footprint and surroundings: © OpenStreetMap contributors (ODbL)
- Roof and ground heights, garden and parking layout: Service public de Wallonie, LiDAR 2021-2022 and latest orthophoto
- Materials, skies and some furniture: Poly Haven (CC0). Font: Caveat (OFL). Engine: three.js (MIT)
