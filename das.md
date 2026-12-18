# Mi Comercio · versión instalable con Google

App para manejar un comercio pequeño: ventas con medio de pago, stock, servicios, equipo (jefes, supervisores y empleados) y balances diarios, semanales y mensuales.

## Cómo funciona

- Es una **app web instalable (PWA)**: se instala en Android, Windows, iPhone y iPad con su ícono y ventana propia, sin pasar por una tienda de aplicaciones.
- Cada persona **inicia sesión con su cuenta de Google**. No depende de Claude.
- Los datos de cada comercio se guardan en **el Google Drive del dueño**, en el archivo `mi-comercio-datos.json`. Quien publica la app no ve los datos de nadie.
- Cada venta o cambio se guarda en Drive al instante. Los demás dispositivos se actualizan cada 15 segundos y al volver a abrir la app.
- La app usa el permiso `drive.file` de Google: solo puede ver el archivo que ella creó o que el usuario elige. No lee el resto del Drive.
- Si el dueño pierde el teléfono, inicia sesión con la misma cuenta de Google en otro dispositivo y recupera todo.

## Paso 1 · Crear las credenciales de Google (una sola vez)

Lo hace quien publica la app. Los dueños de comercios no necesitan hacerlo.

1. Entra a https://console.cloud.google.com y crea un proyecto nuevo.
2. En **APIs y servicios → Biblioteca**, habilita **Google Drive API** y **Google Picker API**.
3. En **Pantalla de consentimiento de OAuth**: tipo **Externo**, completa nombre de la app y correo. En **Alcances** agrega `drive.file`, `openid`, `email` y `profile`.
4. Cuando termines las pruebas, **publica la app** ("En producción"). En modo "Pruebas" solo pueden entrar hasta 100 usuarios agregados a mano. Con estos alcances Google normalmente no pide una revisión de seguridad, pero confírmalo en la consola.
5. En **Credenciales → Crear credenciales → ID de cliente de OAuth → Aplicación web**, agrega en *Orígenes de JavaScript autorizados* la dirección donde publicarás la app (por ejemplo `https://micomercio.netlify.app`). Para probar en tu computadora agrega también `http://localhost:8080`.
6. En **Credenciales → Crear credenciales → Clave de API**, restríngela a tu dominio (referentes HTTP) y a *Google Picker API*.
7. Anota el **número del proyecto** (aparece en el panel principal del proyecto).
8. Abre `config.js` y completa:
   - `CLIENT_ID`: el ID de cliente del punto 5.
   - `API_KEY`: la clave del punto 6.
   - `APP_ID`: el número del punto 7.

## Paso 2 · Publicar la app en internet (HTTPS)

Sube la carpeta completa, tal como está, a cualquier hosting estático gratuito: Netlify (arrastrar y soltar la carpeta), Cloudflare Pages o GitHub Pages. La dirección que te den debe coincidir con la del punto 5.

Para probar en tu computadora: abre una terminal en esta carpeta y ejecuta `python3 -m http.server 8080`, luego entra a `http://localhost:8080`.

## Paso 3 · Instalar en cada dispositivo

- **Android (teléfono o tableta):** abre la dirección en Chrome → menú ⋮ → **Instalar aplicación**.
- **Windows:** abre la dirección en Edge o Chrome → ícono de instalar en la barra de direcciones. Se abre en su propia ventana y queda con acceso directo, como un programa.
- **iPhone / iPad:** Safari → Compartir → **Agregar a inicio**.

## Paso 4 · Generar el APK y el paquete de Windows (opcional)

Entra a https://www.pwabuilder.com, pega la dirección de tu app y elige:

- **Android:** descarga un .zip con el **.apk** (para instalar directamente en un equipo) y un **.aab** (para Google Play). Guarda la clave de firma que incluye: la necesitas para futuras versiones. Sigue las instrucciones de PWABuilder para publicar el archivo `assetlinks.json` en tu dominio; sin eso la app muestra una barra de dirección.
- **Windows:** descarga el paquete para Windows (MSIX).

Los pasos exactos de PWABuilder pueden cambiar; ellos mantienen su propia guía.

## Cómo se usa

**Dueño**
1. Inicia sesión con Google → **Soy el dueño** → crea el comercio (nombre y tipo). Se crea el archivo en su Drive.
2. En **Equipo** ve el código de acceso y puede invitar personas por correo de Google. La invitación comparte el archivo de su Drive con esa persona.
3. En la misma pestaña cambia el rango de cada persona (empleado, supervisor o jefe) o la quita. Al quitarla también se le retira el acceso al archivo.

**Supervisor o empleado**
1. Inicia sesión con Google → **Soy supervisor o empleado** → elige el archivo `mi-comercio-datos` que le compartió el jefe.
2. Escribe el código de acceso y su nombre. Para salir usa **Salir**: queda desvinculado.

**Permisos por rango**
- Jefe: todo. Hasta 2 por comercio (el dueño y uno más).
- Supervisor: ventas y stock. Hasta 10.
- Empleado: solo registra ventas y medios de pago, y ve el total de sus ventas del día. Hasta 100.

**Servicios:** se crean solo con el nombre. El costo y el precio final se piden en cada venta.

## Límites que debes conocer

- **Seguridad:** los permisos por rango los aplica la app. Quien tenga acceso de edición al archivo en Drive podría modificarlo directamente. Para permisos estrictos hace falta un servidor propio con base de datos.
- **Código de acceso:** va dentro del archivo, así que lo pueden leer quienes ya tienen acceso a él. Lo que realmente controla el acceso es la invitación por correo.
- **Tamaño:** todo vive en un solo archivo. Funciona bien para un comercio pequeño; con muchos años de ventas se vuelve lento y convendría archivar.
- **Cambios a la vez:** ventas, productos y personal se fusionan sin perderse. Si dos dispositivos venden el mismo producto en el mismo instante, el descuento de stock de uno puede perderse.
- **Sin internet:** se pueden ver los datos guardados en el dispositivo. Los cambios hechos sin conexión se suben cuando vuelve la señal. El primer inicio de sesión requiere internet.
- **Google Drive** tiene sus propios límites de uso por minuto; en un comercio pequeño no deberían notarse.

## Archivos

- `index.html`, `app.js`: pantallas de la app.
- `drive.js`: inicio de sesión con Google y base de datos en Drive.
- `config.js`: tus credenciales de Google.
- `manifest.webmanifest`, `sw.js`, `icons/`: lo necesario para instalarla.
