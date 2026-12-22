# Glosa

Extensión MV3 cargada en WhatsApp Desktop (Store, WebView2) que transcribe notas de voz en local. Qué hace, instalación y límites en `README.md`; entorno y reglas en `CONTRIBUTING.md`.

## Decisiones
- Alcance actual: **solo transcribir**, en local. Traducir y resumir, después. Los temas no interesan.
- Si algo exigiera enviar audio o texto a un servicio externo, consultarlo antes con el usuario.
- Motor: Parakeet TDT 0.6b v3 int8 en WASM (CPU). Probado contra Whisper large-v3-turbo q4f16 en WebGPU: más fallos y más de 4 veces más lento en un i5-1235U. Whisper small en WebGPU no acabó 134 s de audio en 110 s.
- El mismo modelo en un programa nativo (sherpa-onnx) solo gana de 0,21 a 0,18 s por segundo de audio: no compensa instalar otro programa.
- Trozos de 10 a 20 s con 0,5 s de silencio alrededor (`engine/split.js`). Con trozos de hasta 30 s sin silencio, una prueba pasó del 12 % al 46 % de fallos. Pasar el estado del decodificador entre trozos o penalizar palabras inglesas lo empeora.
- Pulsar una palabra llama a `playback.onSeekEnd` de React, no a `audio.currentTime`: al reproducir, WhatsApp vuelve a la posición que guarda React. Solo mueve la nota; no la reproduce.
- Instalación con `AddBrowserExtensionAsync` sobre el perfil, sin administrador. Las políticas de registro lo piden.

## Comprobado (2026-12-22, WebView2 159.0.4402.72, WhatsApp Web 2.3000.1060370297)
- En una ventana WebView2 aislada y sin sesión: `chrome.offscreen`, hilos WASM, OPFS, descarga del modelo, y el flujo completo sobre notas inventadas que pinta el propio código de WhatsApp.
- Tiempo de cada palabra: 0,01 s de desvío mediano y 0,41 s el peor, en 48 s de voz sintética. El play arranca en la palabra pulsada, también si la nota ya sonaba.
- `install.ps1` con `-TestDir`: instalar, cargar sin argumentos, reinstalar y quitar.
- En WhatsApp Desktop real (2.2649.103.0): `install.ps1` la deja registrada y activa en el perfil, y WhatsApp vuelve a abrirse. Con `start-dev.ps1`, una extensión también carga.

## Sin verificar
- La descarga y lectura de una nota real en WhatsApp Desktop con sesión.

## Trucos
- En una nota inventada hay que asignar `audio.src` desde `InMemoryMediaBlobCache.getOrCreateURL`, o el play se queda esperando para siempre.
- Sin sesión se puede crear un mensaje con `MsgCollection.add` y pintarlo con `WAWebPttMessageComponent.react`; WhatsApp recarga la página al rato.
- Una ventana tapada pausa `requestAnimationFrame`: los botones salen al volver a verla.
- WhatsApp ya carga su propia extensión, Zoom (`ppncngpjbffnoddcfkinoiplldkmafkc`). No tocarla.
- Los `.ps1` llevan BOM: PowerShell 5.1 lo necesita para los acentos.

## Entorno
- Cerrar WhatsApp interrumpe al usuario: avisar y esperar respuesta antes de usar `-Restart`.
- Ni audios, ni textos, ni capturas de chats reales en logs, git o servicios.
