# Alquimia

Juego familiar de combinar elementos para descubrir otros: 472 elementos y mezclas de 2 o 3.
Se juega en https://ekain.amutxastegi.com/alquimia/ y desde ahí se puede instalar en el móvil.
Es una web sin dependencias ni compilación. Funciona sin conexión y cada dispositivo guarda su partida.

    npm start     # http://localhost:8080 (y en la wifi, con la IP de este ordenador)
    npm test      # después de cualquier cambio, también de recetas.txt (las de pantalla necesitan Chrome)

Con `npm start`, las páginas abiertas se recargan solas al cambiar algo en `web/`, también en los móviles.
Hace falta Node 20 o posterior.

Para instalarlo y usarlo sin conexión hace falta HTTPS, así que se instala desde la dirección publicada.
Cada subida a `main` pasa las pruebas y, si van bien, publica `web/` (`.github/workflows/deploy.yml`).
Dependabot vigila cada semana las acciones y los paquetes; hoy no hay ningún paquete.

## Dónde está cada cosa

| Quiero cambiar... | Archivo |
|---|---|
| Elementos, recetas y familias | `web/datos/recetas.txt` (el formato se explica dentro) |
| Reglas, dificultad y reparto de pistas | `web/js/reglas.js` |
| Mezclar y ver el resultado | `web/js/mesa.js`, `web/css/mesa.css` |
| Lista, buscador y filtros | `web/js/lista.js`, `web/css/lista.css`; los filtros se eligen en su ventana |
| Pistas, familias, temas y ajustes | `web/js/pistas.js`, `familias.js`, `temas.js` y `ajustes.js`, `web/css/ventanas.css` |
| Lo que recuerda cada dispositivo: tema, filtros y orden de la lista, y preguntar antes de gastar pistas | `web/js/preferencias.js` |
| Siluetas de lo que falta (lista y pistas) | `web/js/siluetas.js`; los tonos, en `web/css/base.css` |
| Ventanita de un elemento (pulsación larga) | `web/js/elemento.js`, `web/css/ventanas.css` |
| Insignias | `web/js/insignias.js`; las pistas que dan, en `reglas.js` |
| Color y emblema de cada familia, e iconos | `web/js/aspecto.js` |
| Colores generales y letra | `web/css/base.css` |
| Pantallas anchas o móvil tumbado | `web/css/disposicion.css` |
| La partida guardada, también con dos ventanas abiertas | `web/js/estado.js` |
| Guardar y recuperar una copia en un archivo | `web/js/copia.js` |
| Abrir al momento y sin conexión | `web/sw.js`; la lista de archivos la pone `herramientas/empaquetar.js` al publicar |
| Actualizarse solo, sin perder lo que hay en pantalla | `web/js/version.js` |
| Instalarlo como app: invitación y guía | `web/js/instalar.js`; los pasos, en `web/index.html` |
| Pruebas | `pruebas/`; las que juegan en un navegador, en `pantalla.test.js` y `version.test.js` |

## Recetas para cambios habituales

- **Añadir un elemento:** una línea en `recetas.txt` y `npm test`. Si el emoji es nuevo, `npm run fuentes`.
- **Usar una foto o un dibujo:** guardarlo en `web/iconos/propios/` y poner su nombre en lugar del emoji.
- **Cambiar un nombre:** apuntar el anterior, `🍕 Pizza (antes Torta) = ...`; si no, quien lo tenía lo pierde.

## A tener en cuenta

- El juego publicado se abre desde una **copia completa** de su versión; al publicar otra, se baja aparte y se recarga solo.
  Si algo cambiara los archivos por el camino (un optimizador, por ejemplo), no se actualizaría: `sw.js` comprueba su huella.
- El navegador guarda la partida **por dirección**: al cambiar de dirección o de puerto se empieza de cero.
- `reglas.js` no toca la pantalla; así se prueba sin navegador.

## Licencias

Las fuentes Noto Color Emoji y Philosopher son SIL OFL 1.1; el texto está junto a cada una en `web/fuentes/`.
