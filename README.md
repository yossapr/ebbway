# EBBWAY: the roads beneath the tide

An open world game for a desktop browser. You are the Tidekeeper of a coast whose sea has
forgotten how to leave. Wake five Tide Bells in any order; each one lets the sea fall further and
dries out roads nobody living has walked, until you can go down to the Moon Gate itself.

The tide is the one rule the whole world answers to. It floods and ebbs on a clock, the moon rises
as the sea falls, the route finder and the map redraw themselves for the water of this minute, and
your moon horn turns it when you ask.

## Play

**In the browser: https://yossapr.github.io/ebbway/** (desktop, with a mouse and keyboard)

Or on your own machine:

    node serve.ts        # then open http://localhost:8080

It needs no network, no build step and no install.

| Key | Does |
| --- | --- |
| W A S D, mouse | walk, sail and steer; look |
| Shift | run, or catch a gust |
| Space | jump; hold in the air to glide on the kite-cloth |
| E | talk, use, board |
| F | step on or off the sand-skiff |
| R | whistle for the skiff |
| T | moon horn: turn the tide |
| M | the chart; click a bell to set the goal, then 1 for the short low road the tide can take or 2 for the long high road |
| Esc | pause, picture quality, sound |

The journey saves itself in the browser and continues from the title screen.

## Where things are

- `game/src/world/`: the seabed, the tide, the sea, the sky, the road network and what grows on it
- `game/src/landmarks/`: the Moon Gate, seven great places and twelve roadside curiosities
- `game/src/travel/`: the character, walking, swimming, gliding, the sand-skiff and the camera
- `game/src/quest/`: the five bells, their challenges, townsfolk, pearls, the race and the ending
- `game/src/ui/`: chart table, flag line, tide staff, task board and menus, all painted as harbour woodwork; the lettering is a font the game draws for itself
- `game/src/audio/`: procedural music and sound
- `game/src/core/`: materials, picture pipeline, sculpting tools, input and saving
- `game/vendor/`: three.js (MIT), the only library

Every model, texture, map and sound is made by the game's own code when it starts.
