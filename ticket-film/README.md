# ticket.krd: 20s motion film (1920×1080, 60 fps)

One ticket, one continuous move: the screen is a ticket → event types → the redesigned site → seat map becomes an auditorium → scan and tear → 21 tickets become the 21-ray sun → the dot in ticket.krd.

    npm install
    node render.mjs --stills 1.4,8.9,17.3        # single frames -> out/s_*.png
    node render.mjs --fps 60 --sub 8             # all frames, 8-sample motion blur -> out/silent.mp4
    node render.mjs --sub 8 --from 700 --to 820  # re-render only a range, then re-encode
    python3 audio.py out/audio.wav               # soundtrack (needs numpy, scipy)
    ffmpeg -i out/silent.mp4 -i out/audio.wav -c:v copy -af loudnorm=I=-14:TP=-1.5 -ar 48000 -c:a aac -b:a 256k -movflags +faststart out/ticket-krd-film-20s.mp4

- `lib.js`: palette and wordmark (`C`, `BRAND`), easing, stretch-to-fit type
- `tickets.js`: ticket artwork
- `film.js`: scenes and timeline, in beats at 120 bpm

The logo, colours, listings, prices, dates and seat numbers are placeholders, not taken from the live site.
Fonts: Anybody, Vazirmatn (SIL OFL). 3D: three.js. QR: qrcode-generator (encodes https://ticket.krd).
