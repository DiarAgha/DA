# ticket.krd: 24s motion film (1920×1080, 60 fps)

The screen is the logo mark → concert tickets → the real site, switched from English to Kurdish (RTL) → seat map becomes Avenue Theatre → scan and tear → 21 tickets collapse into the TICKET.KRD logo.

    npm install
    node render.mjs --stills 1.4,8.9,17.3        # single frames -> out/s_*.png
    node render.mjs --fps 60 --sub 8             # all frames, 8-sample motion blur -> out/silent.mp4
    node render.mjs --sub 8 --from 700 --to 820  # re-render only a range, then re-encode
    python3 audio.py out/audio.wav               # soundtrack (needs numpy, scipy)
    ffmpeg -i out/silent.mp4 -i out/audio.wav -c:v copy -af loudnorm=I=-14:TP=-1.5 -ar 48000 -c:a aac -b:a 256k -movflags +faststart out/ticket-krd-film-24s.mp4

- `lib.js`: brand colours, logo mark outline, easing, type
- `tickets.js`: ticket artwork
- `film.js`: scenes and timeline, in beats at 120 bpm (the picture holds for 4 beats at beat 16)
- `brand/`: logo and hero photos from ticket.krd

Logo, colours, fonts, photos and most copy come from the live site. Placeholders: seat numbers and the closing line "See you there" in three languages.
Fonts: Bricolage Grotesque, DM Sans, Noto Sans Arabic (SIL OFL). 3D: three.js. QR: qrcode-generator (encodes https://ticket.krd).
The first version (own palette, 20s) is `out/ticket-krd-film-20s.mp4`; its source is in the git history.

## Vertical SaaS cut (1080×1920, 35 s)
`saas.html` + `saas.js` (film), `saas-audio.py` (soundtrack, writes `out/saas/audio.wav`). Final: `out/ticket-krd-saas-vertical-35s.mp4`.
`node render.mjs --page saas.html --dir saas --dur 35 --frames-only --fps 60 --sub 5 --workers 4`
