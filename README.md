# CKL Insta Export 2026 · Claude · Taiwan food map

Static site. Map © OpenStreetMap contributors via OpenFreeMap. Photos are Wikimedia Commons images credited in the app, except where noted.

## Learn the city (branch `learn-the-city`)

Tap the **文** button above the location button to switch it on. Districts, MRT stations and main streets in Xinyi, Da'an, Zhongshan and Songshan become tappable, and each opens a lesson card: the characters, pinyin, meaning of each character, a memory hook, and a speaker button that reads it aloud in Taiwan Mandarin (uses the device's own voice). Each place's detail page also gets **Learn the names**, with its district, its street and its address read out piece by piece.

- Words live in `learn-data.js`. Add a station, street or district there; nothing else needs to change.
- Station dots and street lines come from the map tiles (OpenStreetMap data via OpenFreeMap, © OpenStreetMap contributors, ODbL), so the file holds words only.
- The code is in `learn.js` and `learn.css`, plus one line in `app.js` that lets it add to the detail page.
