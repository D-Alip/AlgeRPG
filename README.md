# AlgeRPG

A cozy pixel art RPG where every math problem you solve moves you one step forward. Something stole the numbers that held the kingdom's roads together, and you bring them back.

![A Ranger facing the Moss Troll](screenshot.png)

The first region, **Factor Forest**, is playable from start to end. It is about factoring: turning something like x² + 5x + 6 into (x + 2)(x + 3).

## Play it

**[Play AlgeRPG in your browser](https://d-alip.github.io/AlgeRPG/)**. Nothing to install, and no account.

## Go on in another browser

The first time you play, the game asks where to save. Choose **Save online** and you get a save code, like `7K2P-QX4D-MW9A`. In another browser, choose **I have a save code** and type it in: your journeys come along. You find your code again under **Your journeys**, **Online saving**.

**What is saved online:** your save progress and info go into a Google Sheet that belongs to the maker of this game, who can read it. That is your hero's name, class, level, gear and steps, your right and wrong answers, a short log of your last 40 fights, how long you played and when. It doesn't ask for an email or a password. Give your hero a made-up name, not your own full name.

You can stop at any time and delete the online copy, under **Online saving**. Or choose **Only here** at the start, and nothing leaves your browser.

## Play without internet

1. On this page, click the green **Code** button, then **Download ZIP**.
2. Right-click the downloaded file and choose **Extract All**. The game can't run from inside the ZIP.
3. Open the new folder and double-click **index.html**. It opens in your browser.

If a text editor opens instead of the browser, right-click `index.html`, choose **Open with**, and pick Firefox, Chrome or Edge.

## Arena: against each other, with phones

A first version for 2 to 6 players. The match is on the big screen, and every player holds a phone. Two players fight a duel, three to six play ten rounds for stars, and computer players can fill the seats. Everyone solves a question of their own level, then picks a move in secret. Your hero can come along with your save code.

- **With phones, from anywhere:** open https://d-alip.github.io/AlgeRPG/arena.html on a computer or TV. It shows a QR code and a room code. Everyone scans the QR code with their phone, or opens https://d-alip.github.io/AlgeRPG/phone and types the room code. In different homes? Share the big screen in a video call.
- **With phones, on your own Wi-Fi:** double-click **start-arena.bat** (it needs [Node.js](https://nodejs.org)). The big screen opens and shows the address and the code for the phones. The phones have to be on the same Wi-Fi as the computer.
- **New to it?** **How to play** on the start screen explains everything on six short pages. It's on every phone too, before the match and between two rounds.
- **On your own:** open **arena.html** and choose **Play on this computer**, against computer players.

## What's in it

- A road of 32 steps through four places, with 24 kinds of creatures and four guardians. Many creatures have something special about them: some poison, some heal, some steal your gold
- Turns with room to think: choose a skill or a normal attack without any hurry, then find the math move and solve the problem on one clock
- Quick sums to dodge what comes back. A right answer halves a blow, and a very quick one avoids it completely. They get harder farther down the road, and good boots help
- Light weapons and shields can parry: a harder answer blocks the blow and throws half of it back
- Wounds stay until you pay for a bed in a camp, and creatures may return when you walk back
- You find out what a creature can do by fighting it. The Monsterpedia keeps what you have seen
- Five classes: Barbarian, Magician, Ranger, Thief and Tinkerer, each with five skills and its own help for problems that are too hard
- 346 things to wear and wield, from common to ancient: two-handed weapons, a second weapon for a second hit, shields, staffs, wands, robes and charms. Gear wears out, and a smith repairs it: after every fight you see what each thing lost and what is left. Camps sell something different every time, and now and then you meet somebody on the road
- Five stats to grow: Might, Fortitude, Nimbleness, Wits and Luck
- Three paces: Standard, Relaxed, and Leisure Run without any timer
- Endless mode for every place you have reached
- Hover over a problem, or press `?`, to read it in plain words
- Music for every place: a tune on the road, slower in its camp and with drums in a fight, and one of its own for each guardian. It steps back while you solve a problem, and has its own switch
- Six save slots

The game saves by itself after every step, always in the browser you play in, and online too if you chose that.

## For the curious

Plain HTML, CSS and JavaScript, with no libraries. The pictures and the font are drawn by the code in the `js/art` files and `tools/make-font.js`, and the music is written down as notes in `js/music.js`. With [Node.js](https://nodejs.org) you can run the tests:

```
node tests/test.js
node tests/rules-test.js
node tests/music-test.js
node tests/arena-test.js
node tests/rooms-test.js
```

Browsers keep files for a while. So that they never mix old and new ones, the pages ask for every file with a version. After changing a file, run `node tools/stamp.js` to renew the versions.

Online rooms for the arena are a small service at Cloudflare, in `rooms/`. It only passes messages between the big screen and the phones, and keeps nothing of a match. For a service of your own: put the address of your pages into `rooms/wrangler.jsonc`, run `npx wrangler login` and `npx wrangler deploy` in that folder, and put the address you get, with `wss://` in front, into `js/rooms.js`. Without an address there, phones only work on the same Wi-Fi.

Online saving is a small script inside a Google Sheet, in `online/`. For a sheet of your own: put both files into the sheet's script editor, run `setup` once, deploy it as a web app that anyone can use, and put its address into `js/online.js`.
