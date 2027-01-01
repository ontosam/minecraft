# Ezra's Blocks 🧱

A gentle, **third-person** Minecraft-style world made for a 6-year-old. It looks
and feels like Minecraft, but it's calmer and built to be easy to navigate:

- 🧒 You see **your character** from behind; the camera follows on its own, so
  you always know where you are.
- 🌞 Always daytime — **nothing scary and you can't "die."**
- 🧱 **Build & dig** by tapping where you want — ~30 kinds of blocks
  (grass, stone, wood, gold, diamond, glass, a pumpkin, colours, and more).
- 🐷 **Cute animals** to walk up to and **pet** (they can follow you).
- 🛡️ **Protect your house** from a *friendly* creeper: it wanders up and nibbles
  a block with a little "uh-oh" — **tap it and it poofs harmlessly**, and your
  blocks always come back. Earns ⭐ for defending. (It never hurts your kid.)
- ⛏️ **Dig for treasure:** hidden **gold and diamond** are buried in the ground —
  dig them up for a sparkle and a ⭐.
- 🌀 **Earn your way to the Nether:** complete a few **goals** (⭐4) and a dormant
  portal **opens** with a celebration. Step through (a little **map** helps you
  find it) into a whole new fiery world, home to **friendly ghasts and blazes** —
  floaty creatures that are fun to find and pet and never hurt anyone.
- ⭐ **Goals** that earn stars and get a little harder over time, so there's
  always a next thing to do.
- 💾 **Auto-saves** on the device and picks up right where he left off.
- 📴 Works offline once added to the home screen. No ads, purchases, chat, or
  other players — completely self-contained.

## ▶️ Play it
Open the link on the iPad (or any computer):

**https://ontosam.github.io/minecraft/**

On the iPad, tap **Share → Add to Home Screen** so it opens fullscreen like a
real app (and so progress is saved durably).

> It updates automatically — whenever a change is pushed to the `main` branch,
> the link refreshes within about a minute.

## 🎮 How to play
**On the iPad (touch):**
- **Walk:** drag the **left** side of the screen. The camera follows behind.
  (Backing up is a gentle step-back.)
- **Look around:** drag the **right** side.
- **Build / Dig:** just **tap the spot** you want. The **Build** / **Dig**
  buttons pick the tool (the active one has a gold ring) and also act right in
  front.
- **Switch view:** tap **🔍 / 🗺️** (top bar) to zoom the camera in close or back
  out to the wide overview — wide is the default so you can see where you are.
- **Find the Nether:** a small **map** (top-right corner) shows a purple 🌀
  marker — walk onto the glowing purple **portal** to travel to the Nether (and
  back through the portal there).
- **Pick a block:** tap the **block button** (top-left) to open the picker.
- **Pet an animal:** walk up and tap **Pet** 🐾.
- **Bonk a creeper:** if a green creeper strolls up to nibble your blocks, **tap
  it** — it poofs harmlessly and your blocks pop back (and you earn a ⭐).
- **Jump:** the **Jump** button (he also auto-hops small steps). **Goals:** ⭐.
  **Go home:** 🏠.

**On a laptop:** **W A S D / arrow keys** to move, **drag the mouse** to look,
and **click** to build/dig.

## 👨‍👩‍👧 For grown-ups
Runs entirely on the device, offline-capable, no ads/purchases/chat. Creations
and goal stars save automatically. If an **"Oops"** screen ever appears, it shows
the details — screenshot it and send it.

## 🛠️ For developers
Zero-dependency static web app (hand-written WebGL, procedural textures, ES
modules, **no build step**). See **[CLAUDE.md](CLAUDE.md)** for full architecture,
the control/camera design, debug hooks, the headless testing approach, deploy
notes, and the roadmap.

```
node scripts/serve.mjs     # serve locally on http://localhost:8000
node scripts/make-icons.mjs # regenerate the PWA icons
```

## 🗺️ What's next
The friendly **creeper** and the **Nether** (portal, minimap, ghasts + blazes)
are now in (see above). Next up: **giants** (big friendly creatures to find and
pet), **villagers with quests**, more goal challenges, and a graphics/atmosphere
pass. Details and rationale in CLAUDE.md.


---

## ⛏️ Ezra's Mine (a second game)

**https://ontosam.github.io/minecraft/mine/** (Share → Add to Home Screen, or
pick **⛏️ Ezra's Mine** in the 🌍 Worlds menu)

An original tap-and-merge mining game in the same style as the mobile games
Ezra likes. Tap the big block to dig and a chest drops onto the board; open it,
then drag two matching blocks together to make a bigger one (18 to discover,
Dirt → Star Block). Bigger blocks earn gold. Put Logs in your Chest and use the
3×3 **Workbench** to craft planks, sticks, swords, pickaxes and armor; dress
your hero in 8 gear slots; chase goofy monsters out of the mine; melt ore in the
furnace; build a village with bricks. **Pip** the old miner shows the way the
first time. All names, characters and art are our own.

**The store is pretend.** Emerald packs, energy refills, chests and a Super Miner
Pass have pretend prices; checkout asks for a "game card" number and only
accepts 16 digits starting **0000** (anything else is declined). No real money
is involved and the number is never saved or sent anywhere.

**Grown-ups:** tap ⚙️, hold the circle for 3 seconds and answer the sum. There
you can turn the energy limit on/off, set a pretend card limit, see every
pretend purchase, set a break reminder, and change sound / read-aloud.


---

## 🎃 Ezra's Pumpkin Patch (a third game)

**https://ontosam.github.io/minecraft/patch/** (Share → Add to Home Screen, or
pick **🎃 Pumpkin Patch** in the 🌍 Worlds menu)

An original drop-and-merge garden game. Slide a finger to aim, let go to drop a
garden goodie into the bed. They fall, roll and bump; when two of the same
touch they grow into the next bigger one — 11 to find, **Pea → Blueberry →
Radish → Onion → Tomato → Potato → Beet → Cabbage → Cauliflower → Sunflower →
Giant Pumpkin**. Two Giant Pumpkins make a Big Harvest. The round ends gently
("The garden bed is full!") when the pile stays over the dotted line; the best
score and the grow-chart are kept. The name, the goodies and all the art are
our own. No ads, no shop, nothing to buy.

```
node patch/tests/rules.mjs        # rules + physics checks (plain Node)
node scripts/make-patch-icons.mjs # regenerate its home-screen icons
```
