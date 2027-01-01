# Minigames (FrogLand)
This project is not yet complete.
A collection of Minecraft Bedrock Edition minigames that can be played concurrently.
Each minigame instance is split into its own custom dimension.

## Games
Includes established games from popular servers such as Kit Pvp, Skywars, and The Bridge.
Will incude unique game ideas in the future as well.
Planned Game Modes:

- Kit Pvp
- Duels
- The Bridge
- Parkour
- Skywars
- Bedwars
- Build Battle

## Features
This project includes a folder of modular, reusable features in ``source/tools/``.

### Combat
- Death Location Tracker
- Custom Death Messages
- Death Time Tracker
- Java Golden Apple Behavior
- Kill Tracker
- Kit Manager

### Commands
- Reusable GameMode command enum
- CustomCommandOrigin utils

### Core
- Bitwise Helpers
- Color Code Enum (§ codes)
- Dye Color Id Enum (For item types - ex: ``${DyeColorId.White}_wool`` -> ``"white_wool"``)
- Entity State (Determine whether player is truly invalid or dead)
- Event Signal Class
- Heap Class (Priority Queues)
- Player Manager (Automatic disconnect cleanup)
- Task Group (For easier batch system.clearRuns)
- Timer

### Dev
- Simulated Player Manager
- Simulated Player Commands

### Entities
- Persistent Entities (Tracked between world loads - ex: npcs, floating text)
- Beam Helper (Simulates beam from entity head which runs a callback on hit)
- Entity Component Utilities
- Shoot Fireball From Entity Helper
- Leap Helper (Similar to The Hive leap items)
- Particle Helpers
- Projectile Tracker
- Temporary Mount Manager

### Items
- Item Component Utilities
- Item Event Manager (Item Use, Item Cooldowns, and Player Swing)

### Minigames
- Teams
- Elimination Manager for Teams (respawns etc.)
- Elimination Session (For solo game modes)
- Abstract Game class
- Game Map Manager (Structure Loading, Ticking Areas, etc)
- Hub/Pvp Spawn helpers (effects, clearing inventory, etc.)
- Spectator Manager
- Voting Manager
- Waiting Rooms

### UI
- Chat Cooldown / Styling Manager
- Container UI
- "Show Form Safe" (To avoid unnecessary errors thrown by mojang)
- Text Formatting Helpers

### World
- Vector3 Bounds Tracker
- [Structure Manager](https://github.com/Frogzalcoatl/mcbe-minigames-behaviors#structure-manager)
- Custom Dimension Manager
- Location Utils (Vector3 & TeleportLocation)
- Ticking Area Queue

Documentation will be written for these features in the future, but for now, they are simply listed here.

## Structure Manager
This project does not rely on a world file.
It solely uses structure files to improve ease of collaboration.

### Exporting Structures
Structures built by contributors should be exported to .mcstructure files using structure blocks in game.

1. To get a structure block, run the following command in game:

```
/give @s structure_block
```

2. Place it and enter its UI, then type anything into the Structure Name field.
	- The name itself is not important, but is required to enable the export button.

3. Adjust the size and offset.
	- Do not include structure blocks within the structure's bounds. (Use offset)
	- Each structure has a maximum size of: (x = 64 Blocks, y = world height, z = 64 Blocks).

4. Click export and save the .mcstructure file(s) to `structures/YourUsernameHere/`.
	- If a structure exceeds the max size, this pack can map multiple structure files to a single in game structure id.
	- Create a folder with your intended structure name, then export each file as 1.mcstructure, 2.mcstructure, etc.

5. Your structure's in-game id has a namespace, followed by a relative file path of subfolders. For example, if you saved to ``structures/ghostly/lobbies/kitpvp.mcstructure``, its in-game id would be "``ghostly:lobbies/kitpvp``"

### Managing Structure Files
**One file needed:**

1. Determine the structure's in-game id `structures/`. (See step 5 above for more info)

2. Add that value to the addIds array in: `source/structures/index.ts`.

**Multiple files needed:**

1. Store position offsets of each structure file in a json file at: `source/structures/json/`. The json file should contain an array of: `["structureId", relativeX, relativeY, relativeZ]`
	
- When choosing a json file location, try to match the file structure in the root `structures/` directory for consistency.

Example:
```json
[
	["username:subfolder/example/1", 0, 0, 0],
	["username:subfolder/example/2", 64, 0, 0]
]
```

2. Import the json file in structures/index.ts. Example Import:
```ts
import example from "./json/username/subfolder/example.json" with { type: "json" };
```

3. Add your structure to the addSchemas map. The key (left value) represents its in game id. Please set this to the structure's relative file path for consistency. Example:
```ts
import example from "./json/username/subfolder/example.json" with { type: "json" };

tools.structures.addSchemas([
	// ...
	["username:subfolder/example", example],
]);
```

### Loading Structures
Use the **/load** command. Example:
```
/load "username:subfolder/example"
```
Loads structure with id "username/myStructure" at the user's current position.
This command should auto complete ids added to the StructureSchemaManager before world startup.
