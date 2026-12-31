Playlist Audio du Nouvel An 2027
================================

Depose tes pistes audio ici (ex. la-nocturne.mp3, a-sky-full-of-stars.mp3,
happy-new-year.mp3, celebration.mp3, auld-lang-syne.mp3), puis lance :

  npm run sync:audio

Le script compresse automatiquement chaque .mp3/.ogg avec ffmpeg en M4A AAC-LC
48 kbps mono 44.1 kHz (-movflags +faststart) et met a jour public/audio/manifest.json.
