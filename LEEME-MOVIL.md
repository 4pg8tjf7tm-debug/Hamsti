# Versión móvil

La app es el mismo juego, empaquetado con [Capacitor](https://capacitorjs.com) 9. La inclinación se lee con un módulo propio (`JaulaPlugin`), que no necesita ningún permiso. Solo se pregunta una vez por el micrófono, y es opcional.

## Android: instalar el APK

1. Pasa `simulador-de-hamster.apk` al móvil y ábrelo.
2. Android pedirá permitir la instalación desde esa app (el navegador o los archivos). Acéptalo.

Si ya tenías la versión anterior, instálala encima: la partida se conserva.

Necesita Android 8 o posterior y el componente «Android System WebView» al día, que se actualiza solo desde Google Play.

## Android: compilarlo tú

Necesitas Node 24, Java 21 y Android Studio (o su SDK, plataforma 37).

```bash
npm install
npm run android
```

El APK queda en `android/app/build/outputs/apk/release/app-release.apk`.

### Publicar en Google Play

El APK entregado va firmado con una clave **de prueba** (`android/firma/prueba.jks`), que no está en el repositorio. Si falta, se usa la clave de depuración de tu equipo: el APK funciona, pero no se instala encima del entregado. Ninguna de las dos sirve para publicar. En Android Studio, usa *Build > Generate Signed App Bundle*, crea tu propia clave y guárdala bien: sin ella no podrás actualizar el juego.

Quien tenga instalada la versión de prueba tendrá que desinstalarla antes de pasar a la de Google Play. Para no perder la partida, antes hay que copiar el código en Ajustes.

## iPhone y iPad

Apple solo permite compilar con un Mac con Xcode, y para instalarla en un iPhone hace falta una cuenta de Apple (gratis para probar en el tuyo, de pago para la App Store).

```bash
npm install
npm run ios
```

Se abre Xcode. En *Signing & Capabilities* elige tu equipo, conecta el iPhone y pulsa ▶.

## Cambiar cosas

| Qué | Dónde |
| --- | --- |
| Nombre e identificador | `capacitor.config.json`, `android/app/build.gradle` y Xcode |
| Icono | Cambia `public/icon-512.png` y ejecuta `npm run iconos` |
| El juego | Edita `src` y vuelve a ejecutar `npm run android` o `npm run ios` |
