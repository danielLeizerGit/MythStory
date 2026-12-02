# Aethelia: Chronicles of the First Age

A 2D side-scrolling MapleStory-inspired Ancient Mythology MMO built in **Stage 1 (Solo Edition)** with a clean `NetworkAdapter` architecture ready for **Stage 2 LAN Co-op**.

## Highlights
- **Hand-Painted 2D MapleStory Aesthetic**: Multi-layered panoramic parallax backdrops (`bg_olympus.jpg`, `bg_world_tree.jpg`, `bg_titan_ruins.jpg`, `bg_login.jpg`) combined with crisp dark-outlined chibi characters, monsters, craggy mossy-earth cliffs, carved marble temples, volumetric forest sunbeams, and an illustrated Ereve-style World Map (`world_map.jpg`).
- **Authentic MapleStory Map Scale** (at 100% base walk speed of `150 px/sec`):
  - **Sanctum of Helios (Capital City)**: `6,916 px × 1,650 px` (~46s base walk time) — 5 districts including the Parthenon Temple of Helios, Agora Marketplace, Hanging Gardens & Waterfalls, and Sky-Chariot Pier.
  - **A Split Mythic Road (Starter Field)**: `3,960 px × 1,500 px` (~26s base walk time) — Lv. 1–4.
  - **Canopy of the World Tree (Dodona Grove)**: `4,200 px × 1,900 px` (~28s base walk time) — Lv. 5–8.
  - **Sunken Ruins of Titan's Pass**: `4,400 px × 1,650 px` (~29s base walk time) — Lv. 9–12.
- **Full Chibi Character Creator & Editor**: Customize Name, Gender, Mythic Race (Hellenian, Titanborn, Nymph, Sylvan, Aetherian), Skin Tone, 10 Hairstyles + 10 Hair Colors, 6 Anime Eye Styles + 8 Eye Colors, and 6 Ancient Outfits + 8 Color Palettes — with live animation previews (`Idle`, `Walk`, `Jump`, `Attack`).
- **9 Religion / Faith Paths & Old-Age Historical Homelands**: Choose **One God** (*Judaism — Ancient Jerusalem*, *Christianity — Ancient Bethlehem*, *Islam — Ancient Mecca*) or **Multi-Gods** (*Greek — Port Kythera*, *Nordic — Kattegat Fjord*, *Egyptian — Ancient Memphis*, *Hindu — Ancient Varanasi*, *Celtic — Hill of Tara*, *Shinto — Yamato Shrine*). Each beginner starts in their faith's authentic old-age city dressed in matching historical religious starter clothing, with innate Faith stat bonuses and a fully open mix-and-match Skill Tree (`[K]`).
- **Dynamic Day/Night & Weather Cycles**:
  - **4 Mythic Time Phases**: *Dawn* (`+10% EXP`, `+15% HP/MP Regen`), *Day* (Solar clarity), *Dusk* (`+10% Crit`, braziers glow), and *Night* (starlit sky, crescent moon, dynamic radial lighting on braziers/portals/obelisks, `+20% EXP`, `+25% Drachma`, nocturnal beasts awaken!).
  - **5 Weather States**: *Clear*, *Rain* (`+20% MP Regen`, slick footing, Naiad Slimes), *Thunderstorm* (lightning flashes, thunder, `+30% Drachma`, Zeus's Storm Eagles), *Mystic Fog* (`+12% Crit`, Stygian Shades), and *Golden Sunbloom* (`+25% EXP`, Apollo Sun-Fawns).
  - **Cycle-Exclusive Monsters**: Lunar Moths, Naiad Rain Slimes, Apollo Sun-Fawns, Stygian Shades, Zeus's Storm Eagles, and Underworld Hounds dynamically materialize and fade with the world cycles.
  - **Future-Ready Skill Synergy Hook (`envSynergy` / `computeSkillEnvModifiers`)**: Every skill declares its elemental & environmental affinity (Solar, Lunar, Storm, Shadow, Nature), automatically gaining damage boosts, MP discounts, or haste when the matching time/weather aligns — highlighted live on the HUD hotbar and `[K]` Skills window.

## Run Locally
```bash
npm install
npm run dev
```

## Controls
- **Move**: `Arrow Left / Right` or `A / D`
- **Jump / Drop Down**: `Space`, `Alt`, or `C` (`Down + Jump` to drop through one-way ledges)
- **Climb Ropes / Ladders & Enter Portals**: `Arrow Up / Down` or `W / S`
- **Basic Strike**: `Ctrl` or `X`
- **Active Skills**: `1`, `2`, `3`
- **Potions**: `Q` (Crimson Nectar HP), `E` (Azure Ambrosia MP)
- **Talk to NPC**: `F`, `Enter`, or click directly on NPC
- **Pickup Loot**: Walk over or press `Z`
- **World Map**: `M`
- **Stats & Skills**: `K`
