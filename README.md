# Ultimate

Cast anime ultimates with your bare hands, through your webcam. Charge it, clench your fist and time stops. Open your hand and everything breaks loose.

**[Play it](https://ultimate-nu.vercel.app)** (a laptop with Chrome works best)

![Super Saiyan in no-camera mode](docs/saiyan.jpg)

> This has bright, flashing lights. Turn on "Softer flashes" on the start screen to tone them down.

## Moves

| Key | Move | How to start it |
|---|---|---|
| 1 | Lightning | Open palm |
| 2 | Fire | One finger up |
| 3 | Ice | Two fingers up |
| 4 | Void | Pinch |
| 5 | Kamehameha | Cup both hands together, then push |
| 6 | Rasengan | Index and pinky up |
| 7 | Shrine | Three fingers up |
| 8 | Spirit Bomb | Both hands above your head, then throw it down |
| 9 | Super Saiyan | Clench both fists, apart |
| W | Wish | Pinky up, then swipe down for a random move |
| V | Two players | Beam clash: pump your hands to push the other beam back |

After a sign, open your hand to charge, clench, then open again to release. Shouting charges any move faster. No camera? Choose "Play without camera" and use the mouse.

## Run it

Needs Node 20 or newer.

```sh
git clone https://github.com/ramzyraz/ultimate.git
cd ultimate
npm install
npm start
```

Then open http://localhost:4173.

## How it works

No framework: plain JavaScript modules, one WebGL 2 shader pipeline and music synthesised live with Web Audio.

- `src/tracker.js`: hand, face, hair and body detection with MediaPipe, and the drawn character for no-camera mode
- `src/main.js`: moves, gestures, wishes, two-player mode and clip recording
- `src/gl.js`: all the visuals
- `src/audio.js`: all the sound, and the shout meter

## Privacy

Your video and voice are processed in your browser and never uploaded. The Content Security Policy in `vercel.json` stops the page from connecting to any other server. Keep it if you host your own copy.

## Credits and licence

The code is under the [MIT licence](LICENSE).

- [MediaPipe](https://github.com/google-ai-edge/mediapipe) and the models in `models/` are by Google, under Apache 2.0
- Dela Gothic One and Zen Kaku Gothic New are under the SIL Open Font License

This is a free fan project. It is not affiliated with or endorsed by the owners of Dragon Ball, Naruto or Jujutsu Kaisen; those names belong to their owners and are not covered by the MIT licence.
