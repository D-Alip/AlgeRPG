# AlgeRPG

A cozy pixel art RPG where every math problem you solve moves you one step forward. Something stole the numbers that held the kingdom's roads together, and you bring them back.

![A Ranger facing the Moss Troll](screenshot.png)

The first region, **Factor Forest**, is playable from start to end. It is about factoring: turning something like x² + 5x + 6 into (x + 2)(x + 3).

## How to play

1. On this page, click the green **Code** button, then **Download ZIP**.
2. Right-click the downloaded file and choose **Extract All**. The game can't run from inside the ZIP.
3. Open the new folder and double-click **index.html**. It opens in your browser.

Nothing to install, no account, and no internet needed once you have it. If a text editor opens instead of the browser, right-click `index.html`, choose **Open with**, and pick Firefox, Chrome or Edge.

## What's in it

- Five classes: Barbarian, Magician, Ranger, Thief and Tinkerer, each with five attacks and its own help for problems that are too hard
- Quick sums to dodge enemy attacks, and a bonus for fast answers
- Three paces: Standard, Relaxed, and Leisure Run without any timer
- Endless mode for every place you have reached
- Hover over a problem, or press `?`, to read it in plain words
- Six save slots

The game saves by itself, in the browser you play in. To keep your journeys, stay with the same browser and leave the folder where it is.

## For the curious

Plain HTML, CSS and JavaScript, with no libraries. The pictures and the font are drawn by the code in `js/art.js` and `tools/make-font.js`. With [Node.js](https://nodejs.org) you can run the tests:

```
node tests/test.js
```
