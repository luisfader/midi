# Luis Fader Música Compositor

*Luis Fader Music Composer · Luis Fader Музыка Композитор · Luis Fader Musica Compositore*

Compositor MIDI sencillo en el navegador, al estilo Anvil Studio: varias pistas, editor de piano roll, reproducción y descarga en `.mid` o `.wav`.

- Lápiz, selección y goma; cuadrícula y duración de nota ajustables; velocidad por nota.
- Interfaz en español, inglés, ruso e italiano (se elige arriba a la derecha).
- Dos formas de escribir: **piano roll** y **partitura** (pentagrama doble, clave de sol, de fa o de percusión según el instrumento; tonalidad, figuras con puntillo y tresillo, alteraciones, ligaduras y silencios automáticos).
- La canción no tiene un largo fijo: el editor se sigue extendiendo y la canción crece sola al escribir más allá del final.
- **Ritmos** (`ritmos.html`): caja de ritmos por pasos con los kits de batería de GeneralUser GS (Standard, Room, Power, Electronic, 808/909, Dance, Jazz, Brush, Orquestal, SFX), 4 patrones encadenables, swing, acentos, estilos de ejemplo (rock, funk, bossa nova, cumbia, salsa, chacarera, milonga…), descarga en .mid/.wav y envío directo al compositor como pista de batería.
- **Se puede instalar como aplicación** (PWA) en el celular o la computadora, con su ícono y su propia ventana, y funciona **sin internet**: la página, la fuente de la partitura y los dos bancos de sonido quedan guardados en el dispositivo.
- 128 instrumentos General MIDI.
- Pistas de batería (canal 10) con un carril por instrumento: bombo, redoblante, hi-hats, toms, platillos y percusión latina.
- Recibe canciones de **[Luis Fader Gran Compositor](https://luisfader.github.io/Compositor/)** (botón «Abrir en el editor MIDI»): se pueden reemplazar la canción actual o sumarse como pistas nuevas, y se puede deshacer.
- Abre archivos `.mid` y descarga la canción como `.mid` o `.wav`.
- Privacidad: la canción se guarda solo en el navegador de cada persona; nada se sube a ningún servidor.
- Suena con SoundFonts General MIDI reales, con reverb:
  - **GeneralUser GS v2.0.3** de S. Christian Collins (`sonidos/GeneralUser-GS.sf2`, 31 MB, alta calidad; licencia en `sonidos/GeneralUser-GS-LICENSE.txt`, más información en https://schristiancollins.com/generaluser.php).
  - **TimGM6mb** (`sonidos/TimGM6mb.sf2`, 6 MB, liviano; GPL-2, ver `sonidos/LICENCIA.txt`).
  - También se puede cargar cualquier SoundFont `.sf2` propio.
- También puede sonar por un dispositivo MIDI externo (Web MIDI, Chrome/Edge).

Es un único archivo, `index.html`; con GitHub Pages activado queda en `https://luisfader.github.io/midi/`.

La partitura se dibuja con la fuente musical **Bravura** de Steinberg (`fuentes/Bravura.woff2`, SIL Open Font License 1.1, ver `fuentes/Bravura-LICENSE.txt`).
