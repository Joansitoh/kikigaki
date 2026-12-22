<h1 align="center">Glosa</h1>

<p align="center">
  <strong>Transcribe las notas de voz de WhatsApp Desktop en tu PC, sin enviarlas a ningún servicio.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/WhatsApp_Desktop-Windows-0078D4" alt="WhatsApp Desktop para Windows">
  <img src="https://img.shields.io/badge/Manifest-V3-21c063" alt="Manifest V3">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-MIT-blue" alt="Licencia MIT"></a>
</p>

<p align="center">
  <img src="docs/captura.png" width="420" alt="Una nota de voz con el botón de transcribir junto al de reproducir y el texto debajo">
</p>

*Glosa: nota que se escribe junto a un texto para explicarlo.*

> Proyecto no oficial, sin relación con WhatsApp ni Meta.

## Qué hace

- Añade un botón **Transcribir** junto al de reproducir de cada nota de voz. El texto aparece debajo y se puede copiar.
- Al pulsar una palabra, la nota se coloca en ese momento para escucharla desde ahí.
- Transcribe en el propio PC, con el procesador. No necesita tarjeta gráfica, cuenta ni clave.
- No reproduce la nota para transcribirla.
- En las notas largas, el texto va apareciendo por partes.

## Instalación

Necesitas Windows 10 u 11 y [WhatsApp de Microsoft Store](https://apps.microsoft.com/detail/9NKSQGP7F2NH), abierto al menos una vez. **No hace falta ser administrador.**

1. Descarga este repositorio (**Code → Download ZIP**) y descomprímelo, o clónalo.
2. Abre PowerShell en esa carpeta y ejecuta:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -Restart
```

`-Restart` cierra WhatsApp y lo vuelve a abrir. Para actualizar, descarga la versión nueva y repite el comando.

La primera vez que pulses **Transcribir**, Glosa pedirá descargar el modelo de voz (660 MB). Solo ocurre una vez.

Para quitarla:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -Restart -Uninstall
```

## Privacidad

- Ni los audios ni los textos salen del PC.
- Glosa solo se conecta a Internet para descargar el modelo desde Hugging Face. El audio que falte lo descarga WhatsApp, como al pulsar su botón.
- Las transcripciones no se guardan: se pierden al cerrar WhatsApp.
- Sin telemetría y sin registros. Nunca envía mensajes.

## Calidad y límites

Medido en un portátil con un Intel Core i5-1235U y 16 GB de memoria, con grabaciones públicas en español comprimidas como las notas de voz:

| Audio | Palabras falladas | Tiempo |
|---|---|---|
| 22 frases sueltas de Common Voice (España y América) | 2,6 % | 0,21 s por segundo de audio |
| 4 lecturas de unos 90 s de Multilingual LibriSpeech | 5,0 % | 0,16–0,20 s por segundo de audio |

- Son lecturas en voz alta. Con ruido, música o varias personas hablando a la vez, cuenta con más fallos.
- Los nombres propios y las palabras extranjeras son lo que peor sale.
- Reconoce solo el idioma entre [25 europeos](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3). **El catalán, el gallego y el euskera no están.**
- Con el modelo cargado ocupa alrededor de 1,5 GB de memoria. Se libera tras 5 minutos sin usarlo.
- Las notas de una sola escucha no se transcriben.

## Cómo funciona

WhatsApp Desktop es WhatsApp Web dentro de WebView2. Glosa es una extensión Manifest V3 que se registra en ese perfil sin modificar los archivos de WhatsApp.

| Parte | Qué hace |
|---|---|
| `extension/whatsapp/` | Lo único que conoce WhatsApp: encuentra las notas y pide el audio a la propia página |
| `extension/content.js` | El estado de cada nota: qué se está transcribiendo y qué ha salido |
| `extension/view.js` | Lo que se ve: el botón, el progreso y el texto |
| `extension/engine/` | Descarga el modelo, corta el audio en trozos y lo transcribe en un documento oculto |
| `scripts/install.ps1` | Registra la extensión en el perfil de WhatsApp |

El modelo es [Parakeet TDT 0.6b v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) de NVIDIA, ejecutado con [ONNX Runtime Web](https://onnxruntime.ai). Se comparó con Whisper large-v3-turbo sobre la gráfica integrada: con las mismas 10 frases, Whisper falló más (8,4 % frente a 3,7 %) y tardó más de 4 veces más.

## Riesgos

- Los términos de WhatsApp no permiten extensiones no oficiales. Úsala bajo tu responsabilidad.
- Lee el audio con código interno de WhatsApp. Una actualización puede romperla; en ese caso, Glosa lo indica bajo la nota.

## Más adelante

Traducir mensajes y resumir conversaciones. Por ahora, Glosa solo transcribe.

## Desarrollo

Consulta [CONTRIBUTING.md](CONTRIBUTING.md).

## Licencia

El código de Glosa tiene licencia [MIT](LICENSE). Usa trabajo de terceros:

- **Parakeet TDT 0.6b v3**, de NVIDIA, con licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se descarga [convertido a ONNX y cuantizado a int8](https://huggingface.co/istupakov/parakeet-tdt-0.6b-v3-onnx) por istupakov.
- **ONNX Runtime Web** 1.31.1, de Microsoft, con licencia [MIT](extension/vendor/onnxruntime-web/LICENSE).
