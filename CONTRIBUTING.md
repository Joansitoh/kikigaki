# Contribuir a Glosa

Gracias por tu interés. Los errores y las propuestas van en *Issues*; para cambios grandes, abre uno antes de escribir código.

**No incluyas nunca audios, textos ni capturas de chats reales** en un *issue*, un *pull request* o una prueba. Usa grabaciones públicas o voces sintéticas.

## Preparar el entorno

La extensión no se compila: es JavaScript sin dependencias que instalar. Para las pruebas hace falta [Bun](https://bun.sh).

```powershell
bun test                                      # pruebas del corte de audio
.\scripts\start-dev.ps1 -Restart              # abre WhatsApp con la extensión de esta carpeta
.\scripts\install.ps1 -TestDir C:\tmp\glosa   # prueba el instalador sin tocar WhatsApp
```

`start-dev.ps1` solo vale para esa sesión: si abres WhatsApp desde Inicio, carga la versión instalada, si la hay. `-Restart` cierra WhatsApp a la fuerza.

Al ejecutar la extensión desde esta carpeta, los cambios se aplican al volver a lanzar `start-dev.ps1`. Con la versión instalada hay que repetir `install.ps1`.

## Reglas del código

- Los audios y los textos no salen del PC ni aparecen en registros.
- Nada envía mensajes ni marca notas como escuchadas.
- El texto se inserta con `textContent`, nunca con `innerHTML`.
- Todo lo que depende de WhatsApp va en `extension/whatsapp/`: el HTML en `dom.js` y el código interno en `page.js`.
- Interfaz, comentarios y documentación, en español.
- La `key` de `manifest.json` fija el identificador de la extensión. Si cambia, los usuarios pierden el modelo descargado.

## Si WhatsApp cambia

1. Comprueba si el botón aparece. Si no, revisa el selector de `dom.js`.
2. Si aparece pero dice que WhatsApp ha cambiado, revisa los módulos que usa `page.js`: `WAWebMsgCollection`, `WAWebMediaInMemoryBlobCache` y `WAWebMediaStore`.
3. Si al pulsar una palabra pide reproducir la nota antes, revisa `seek` en `page.js`: usa `playback.onSeekEnd`, de los componentes de React.
4. Anota en `dom.js` la versión con la que lo has comprobado.

## Si cambias el modelo o el corte de audio

Mide antes y después con audios de más de un minuto, no solo con frases sueltas. Con trozos de más de 20 s, o sin silencio alrededor, Parakeet puede cambiar a inglés o saltarse frases enteras.

## Pull requests

Explica qué cambia, por qué y cómo lo has probado. Al contribuir aceptas que tu código se publique con la licencia [MIT](LICENSE).
