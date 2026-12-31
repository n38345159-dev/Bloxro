# Bloxro

**[Play it in your browser](https://n38345159-dev.github.io/Bloxro/)** | **[Download the Windows apps](https://github.com/n38345159-dev/Bloxro/releases/latest)**

A 3D block game platform: play games with friends, and make your own with **drag-and-drop code blocks** (Scratch style). Want to type instead? One button turns your blocks into Lua, and back again.

![Website](docs/site.jpg)

| Bloxro Studio: build in 3D | Snap code together |
|---|---|
| ![Studio](docs/studio.jpg) | ![Code blocks](docs/code.jpg) |

| Play with friends | Make your buddy |
|---|---|
| ![Multiplayer](docs/multiplayer.jpg) | ![Buddy maker](docs/buddy.jpg) |

## What's in the box

| Thing | What it does |
|---|---|
| **Bloxro Player** (`Bloxro-Player-Setup.exe`) | The game app. Pick a game, press Play. |
| **Bloxro Studio** (`Bloxro-Studio-Setup.exe`) | Separate app for making games. Build in 3D, snap code blocks, press Play to test, Publish. |
| **Website** | Same thing in a browser. Works on phones too (add it to your home screen and it acts like an app). |

The apps update themselves: when a new version is out, they download it and show a **Restart now** button.

Windows may say "Windows protected your PC" because the apps aren't signed (that costs money). Click **More info > Run anyway**.

## Make a game in 1 minute

1. Open Studio and pick **Empty Baseplate** (or a ready-made game to change).
2. Drag a **Block** from the toolbox into your world. Pull the arrows to move it.
3. Click **Give it code**. Drag out `when a player touches me`, then snap `launch player up 100` under it.
4. Press **Play**, then jump on your block. Boing!
5. Press **Publish** and your friends can play it.

The toolbox has 51 ready-made things: trees, houses, zombies, coins, checkpoints... The ones with a small puzzle piece already have code.

## Games that remember you

Click **Saving** in Studio and flip the switches. Scores, checkpoints and tools then come back when a player returns, even days later. Every game that does this has a 💾 on its picture, and a list of its best players.

![Saving](docs/saving.jpg)

To save anything else (pets, levels, best times), use the green *Saving* blocks, or type it:

```lua
game.onJoin(function(player)
  player.data.Visits = player.data.Visits + 1
  screen.text("You were here " .. player.data.Visits .. " times!", "top")
end)
```

`player.data.Visits` is different for every player. `game.data.Visits` would be one number for everybody.

The saves live on the computer that runs Bloxro, or in your own browser on the play-alone website. **Start over** on a game's page erases your progress in that game.

## Buttons and text on the screen

Open the **Screen** tab, add a button, drag it where you want it, then click **Make it do something**. The blocks are in the *Screen* group.

![Screen tab](docs/screen.jpg)

## Tools (swords, blasters, anything)

In Studio, add a **Sword**, **Blaster** or **Builder** from *Tools*. Or click any object you made and change **Tool** to *Everyone starts with it* or *Pick it up to get it*. Its code goes under `when a player uses me`. Players press 1-9 (or tap) to hold a tool, then click to use it.

![Tools](docs/tools.jpg)

**Send people flying:** use `BONK!` in a tool, or `knock player away from me` in any object. `when a player bonks someone` and `when a player knocks someone out` go in the Whole Game code. The **Flapjack Fling** starter game shows how it all fits together.

## Making new things while the game runs

The *World* blocks can create a new object or copy one you built. Inside `create a ... and tell it to`, "me" is the new object. In Lua:

```lua
workspace.add("ball", 0, 20, 0, function(me)
  me.color = "#ff4757"
  me.falls = true
  wait(5)
  me.delete()
end)
```

A game can have 300 of these at once. After that, the oldest one disappears.

## Typing code (Lua)

In the **Code** tab, click **Keyboard version** to see your blocks as Lua. Change it, then click **Block version** to go back. Tap **All the commands** to see everything you can type.

![Keyboard version](docs/lua.jpg)

```lua
gui.Button.onClick(function(player)
  gui.Button.text = "hello! my name is " .. player.name
  player.launch(100)
end)
```

It is a small, simple Lua made for Bloxro, so Roblox scripts won't work if you paste them in. There are no tables or custom functions, and `-- comments` are lost if you change the blocks afterwards.

## Play with friends

- **Same wifi:** the Player shows an address under *Friends*. They open it in a browser, or type it into *Join a friend's server*. If Windows asks about the firewall, allow private networks. Your app has to stay open.
- **Whole internet:** put the server on a host. There is a `Dockerfile`, so any Docker host works. Keep the `/data` folder on a permanent disk or published games disappear on restart.

Before you invite strangers: the chat filter is small and there is no moderator or report button. It's meant for you and your friends.

## On phones and tablets

The `.exe` apps are for Windows. On a phone, open the address shown under *Friends* in the phone's browser (same wifi, Bloxro open on the PC). Games have a joystick and jump button, and Studio works by touch at `/studio`. Use the browser's **Add to Home Screen** to get an app icon.

## For people who like terminals

```
npm install
npm start            # website at http://localhost:3000
npm test
npm run site         # refresh site/, the play-alone copy that GitHub Pages shows
npm run app:player   # or app:studio
npm run build        # both .exe installers, in dist/
npm run pictures     # new pictures of the starter games and toolbox things (needs Playwright and npm start)
```

- `shared/room.js`: the game brain. Runs the drag-and-drop scripts, on the server and in Studio's Play button
- `shared/saves.js`: what games remember
- `shared/templates.js` and `shared/kit.js`: the starter games, and the ready-made things in Studio's toolbox
- `public/js/blocks.js`: the list of code blocks (one line each). A new block also needs its action in `room.js`
- `public/js/lua.js`: turns blocks into Lua and Lua into blocks
- `server/`: website, saved games, multiplayer
- `desktop/`: the two Windows apps

Bloxro is its own fan-made project. It is not made by or connected to Roblox or Scratch.
