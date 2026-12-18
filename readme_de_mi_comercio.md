# 🏪 Mi Comercio

**Mi Comercio** es una aplicación web instalable (PWA) pensada para gestionar pequeños comercios y emprendimientos de forma simple, rápida y sin costos de servidores. Permite registrar ventas con distintos medios de pago, controlar stock, gestionar servicios, organizar un equipo de trabajo y consultar balances diarios, semanales y mensuales.

🔗 **Accedé a la app:** [https://deadpixelargsur.github.io/Mi-Comercio-App/](https://deadpixelargsur.github.io/Mi-Comercio-App/)

---

## 💡 Cómo surgió el proyecto

La idea nació de una necesidad real y cercana: **un amigo me pidió una aplicación pequeña y práctica para poder manejar su emprendimiento** sin tener que depender de planillas complicadas ni pagar suscripciones mensuales por sistemas de gestión pensados para grandes empresas.

El objetivo desde el primer día fue crear algo:
- **Simple e intuitivo**, para usarlo directo desde el celular o la compu del mostrador.
- **Privado y económico**, donde los datos pertenezcan exclusivamente al dueño del comercio.
- **Accesible desde cualquier dispositivo**, sin necesidad de pasar por tiendas de aplicaciones ni procesos de instalación complejos.

---

## ✨ Características principales

- **Ventas y medios de pago:** registro rápido de cada venta indicando cómo pagó el cliente.
- **Control de stock:** gestión de productos y actualización automática con cada venta.
- **Servicios:** creación de servicios por nombre, cargando costo y precio final en el momento de la venta.
- **Gestión de equipo y permisos:** tres rangos de acceso para trabajar de forma ordenada:
  - **Jefe:** acceso total (hasta 2 por comercio, incluyendo al dueño).
  - **Supervisor:** gestión de ventas y stock (hasta 10).
  - **Empleado:** registro de ventas, medios de pago y vista de su total del día (hasta 100).
- **Balances:** resúmenes diarios, semanales y mensuales para seguir el rendimiento del negocio.
- **Sincronización en la nube:** los cambios se guardan al instante en Google Drive y se actualizan automáticamente en los demás dispositivos vinculados.
- **Instalable (PWA):** funciona con su propio ícono y ventana independiente en Android, Windows, iPhone y iPad.

---

## 🔒 Privacidad y funcionamiento con Google Drive

**Mi Comercio** no tiene servidores propios ni bases de datos externas. Cada usuario inicia sesión con su cuenta de Google y todos los datos del negocio se guardan en un único archivo llamado `mi-comercio-datos.json` dentro del **Google Drive del dueño**.

- La aplicación utiliza el permiso `drive.file`, lo que significa que **solo puede acceder al archivo que ella misma creó o que el usuario eligió**; no puede ver el resto de los archivos de tu Drive.
- Si el dueño cambia o pierde el teléfono, simplemente inicia sesión con la misma cuenta en otro dispositivo y recupera toda la información.
- Podés leer más detalles en la [Política de Privacidad](https://deadpixelargsur.github.io/Mi-Comercio-App/privacidad.html).

---

## 📲 Cómo instalarla en tu dispositivo

No hace falta descargar nada de Play Store ni de la App Store. Abrí el enlace de la app y seguí estos pasos según tu equipo:

- **Android (Chrome):** abrí la dirección → menú **⋮** → **Instalar aplicación**.
- **Windows (Chrome o Edge):** abrí la dirección → hacé clic en el ícono de **Instalar** en la barra de direcciones.
- **iPhone / iPad (Safari):** abrí la dirección → botón **Compartir** → **Agregar a inicio**.

---

## 🚀 Cómo empezar a usarla

### Si sos el dueño del comercio
1. Iniciá sesión con tu cuenta de Google.
2. Elegí **Soy el dueño** y creá tu comercio (nombre y tipo).
3. El archivo de datos se creará automáticamente en tu Google Drive.
4. Desde la pestaña **Equipo**, podés ver el código de acceso e invitar a tus colaboradores con su correo de Google.

### Si sos supervisor o empleado
1. Iniciá sesión con tu cuenta de Google.
2. Elegí **Soy supervisor o empleado** y seleccioná el archivo `mi-comercio-datos` que te compartió el dueño.
3. Ingresá el código de acceso y tu nombre para empezar a trabajar.

---

## 🛠️ Tecnologías utilizadas

- **Frontend:** HTML, CSS y JavaScript (PWA con `manifest.webmanifest` y Service Worker).
- **Autenticación y almacenamiento:** Google OAuth 2.0, Google Drive API y Google Picker API.
- **Alojamiento:** GitHub Pages.

---

## 📬 Contacto

¿Tenés alguna consulta o sugerencia? Podés escribir a **deadpixelargsur@gmail.com**.