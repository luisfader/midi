# Luis Fader Música Compositor

*Luis Fader Music Composer · Luis Fader Музыка Композитор · Luis Fader Musica Compositore*

Compositor MIDI sencillo en el navegador, al estilo Anvil Studio: varias pistas, editor de piano roll, reproducción y exportación a `.mid`.

- Lápiz, selección y goma; cuadrícula y duración de nota ajustables; velocidad por nota.
- Interfaz en español, inglés, ruso e italiano (se elige arriba a la derecha).
- 128 instrumentos General MIDI.
- Pistas de batería (canal 10) con un carril por instrumento: bombo, redoblante, hi-hats, toms, platillos y percusión latina.
- Abre y exporta archivos `.mid` (formato 1).
- **Guardar en el repositorio**: guarda y abre los MIDI en la carpeta `canciones/` de este repositorio. Necesita un token de GitHub (fine-grained, solo para el repositorio `midi`, permiso *Contents: Read and write*), que queda guardado únicamente en el navegador.
- Suena con un SoundFont General MIDI real (`sonidos/TimGM6mb.sf2`, GPL-2, ver `sonidos/LICENCIA.txt`) con reverb; se puede cargar cualquier SoundFont `.sf2` propio. Exporta a `.wav`.
- También puede sonar o por un dispositivo MIDI externo (Web MIDI, Chrome/Edge).
- La canción se guarda sola en el navegador.

Es un único archivo, `index.html`; con GitHub Pages activado queda en `https://luisfader.github.io/midi/`.
