# Ayuda de Mango

<a id="configuracion"></a>
## Archivo de configuración

Mango lee `config/config.yml` o, si no existe, `config/config.yaml` al arrancar.
El instalador genera el archivo. Para configurarlo a mano, usa [el archivo de ejemplo](../config/config.example.yml) y define la URL del panel, el dominio base y el secreto del servidor.
Reinicia Mango después de guardar los cambios. Para una instalación nueva, sigue la [guía de instalación en un VPS](instalar-en-vps.md).

<a id="instalar-sitio"></a>
## Instalar un sitio con Newt

Un sitio conecta Mango con la red donde están tus servicios. Newt abre el túnel hacia Mango desde esa red.
Ve a **Sitios → Añadir sitio**, elige Newt y copia el comando para la plataforma del equipo que hará de conector.
Ejecuta el comando en ese equipo y comprueba que el sitio quede en línea. La [guía para VPS](instalar-en-vps.md) incluye un ejemplo con Docker.

<a id="integracion-docker"></a>
## Integración con Docker

Mango puede leer etiquetas de contenedores a través de Newt para aplicar definiciones de recursos.
Da al conector acceso al socket de Docker, indícale la ruta del socket y activa **Habilitar socket Docker** en los ajustes generales del sitio.

<a id="dominios"></a>
## Dominios y DNS

El dominio base sirve para asignar direcciones a los recursos públicos. Configúralo al instalar Mango o en la sección `domains` del archivo de configuración.
En la pantalla de configuración del dominio, copia los registros que muestra Mango a tu proveedor de DNS.
En un VPS con IP pública, consulta el [ejemplo de registros DNS](instalar-en-vps.md#2-dns).

<a id="cache-dns"></a>
## Caché DNS al abrir un recurso privado

La página de aviso indica que ese dominio corresponde a un recurso privado. Conéctate con el cliente de Mango para acceder.
Si sigues viendo el aviso tras conectarte, el navegador podría conservar la dirección anterior. Cierra por completo la pestaña o el navegador, vuelve a abrirlo y visita de nuevo el recurso.

<a id="tcp-udp"></a>
## Publicar un servicio TCP o UDP

Un recurso TCP o UDP reenvía un puerto público al servicio de destino. Para mostrar estas opciones, activa `flags.allow_raw_resources` en la configuración.
En **Recursos públicos → Añadir**, elige TCP o UDP, indica el puerto público y añade el destino con su sitio, dirección y puerto.
El asistente muestra el punto de entrada de Traefik y el mapeo de puertos de Docker que corresponden al protocolo y al puerto elegidos.

<a id="rutas-multisitio"></a>
## Enrutamiento por varios sitios

Asignar varios sitios permite usar otro conector si uno deja de estar disponible.
En la configuración del recurso privado, selecciona varios sitios Newt en el campo **Sitios**. Elige sitios desde los que se pueda alcanzar el mismo destino.
Los formularios de destino que admiten varios sitios también permiten seleccionarlos al configurar una conexión desde el navegador.

<a id="ssh"></a>
## Servidor SSH y servicio de autenticación

Al crear un recurso SSH, elige entre Mango SSH, que ejecuta los comandos en el equipo del conector, y un servidor SSH estándar, como OpenSSH.
Con un servidor estándar y aprovisionamiento automatizado, indica si el servicio de autenticación corre en el sitio o en el equipo remoto. Para el equipo remoto debes indicar también el puerto de ese servicio.
Configura el servicio de autenticación en el equipo elegido antes de usar el aprovisionamiento automatizado.

<a id="ssh-autenticacion"></a>
## Autenticación SSH

Con la autenticación manual, usa las credenciales de una cuenta existente en el equipo. El cliente SSH web ofrece inicio de sesión con contraseña o clave privada.
El aprovisionamiento automatizado prepara usuarios, grupos y permisos de sudo en el equipo. Selecciona el método en los ajustes del recurso SSH.

<a id="destino-ssh"></a>
## Destino de una conexión SSH

Al crear o editar un recurso SSH público, elige el sitio Newt que alcanza el servidor SSH e indica su dirección y puerto. El formulario propone el puerto 22.
En modo Mango SSH, selecciona el sitio donde quieres ejecutar los comandos. La conexión usa el propio equipo del conector.

<a id="destino-rdp"></a>
## Destino de un escritorio RDP

Un recurso RDP permite abrir en el navegador un escritorio remoto que ya ofrece ese protocolo.
Al crear o editar el recurso público, selecciona los sitios Newt que llegan al equipo e indica la dirección y el puerto del servidor RDP. El formulario propone 3389.

<a id="destino-vnc"></a>
## Destino de un escritorio VNC

Un recurso VNC permite abrir en el navegador un escritorio remoto que ya cuenta con un servidor VNC.
Al crear o editar el recurso público, selecciona los sitios Newt que llegan al equipo e indica la dirección y el puerto del servidor VNC. El formulario propone 5900.

<a id="id-organizacion"></a>
## ID de la organización

El ID identifica la organización a la que quieres entrar. Es el primer segmento de la ruta cuando abres los ajustes de esa organización en el panel.
Si la pantalla de inicio de sesión te pide el ID y no lo conoces, copia ese segmento de la dirección de sus ajustes o pídelo a quien administra la organización.

<a id="cli"></a>
## Cliente de máquina con la CLI

Un cliente de máquina conecta un equipo a sus recursos privados mediante credenciales propias del dispositivo.
En **Clientes → Clientes de máquina**, añade el cliente y abre sus instrucciones de instalación. Elige tu plataforma y copia los comandos con el ID, el secreto y la URL del servidor.
Las instrucciones también ofrecen instalar un servicio y consultar su estado con `mango service status client`.

<a id="cli-docker"></a>
## Cliente de máquina en Docker

Puedes ejecutar el cliente de máquina en un contenedor con la imagen `ghcr.io/magnodaza/mango-olm`.
En las instrucciones del cliente, elige **Docker** y copia el ejemplo de Compose o el comando de Docker. El ejemplo incluye las credenciales, la red del host, el permiso `NET_ADMIN` y el acceso al dispositivo de túnel.

<a id="oidc"></a>
## Inicio de sesión con OpenID Connect

Un proveedor OpenID Connect permite iniciar sesión en Mango con una cuenta de otro sistema.
En **Administración → Proveedores de identidad**, crea un proveedor global de tipo OpenID Connect y abre la pestaña **OAuth**.
Registra en el proveedor la URL de retorno que muestra Mango. En el panel indica las URL de autorización y de token, el ID y el secreto del cliente.

<a id="oidc-token"></a>
## Datos de usuario en el token de identidad

La configuración del token le indica a Mango de qué campos leer los datos de la cuenta.
En **OAuth → Token**, usa un identificador estable como `sub` para que un cambio de correo conserve la cuenta. También puedes ajustar los ámbitos de OAuth separados por espacios y la ruta al correo.

<a id="aprovisionamiento"></a>
## Aprovisionamiento de usuarios

En la pestaña **Aprovisionamiento** del proveedor global puedes permitir el alta manual o crear cuentas cuando los usuarios inician sesión.
Si activas el aprovisionamiento automático, configura las asignaciones de organizaciones y roles que correspondan a los datos del proveedor.

<a id="usuario-idp"></a>
## Añadir un usuario de un proveedor

Habilita el aprovisionamiento manual en el proveedor global. Luego abre **Acceso → Usuarios → Añadir usuario** dentro de la organización.
Elige el proveedor de identidad e indica el identificador del usuario que coincide con el campo configurado en el token. Asigna el rol y guarda.

<a id="usuario-idp-gestionado"></a>
## Usuario gestionado automáticamente

Cuando el aprovisionamiento automático está activo, Mango usa los datos del proveedor para gestionar la pertenencia y los roles al iniciar sesión.
Para cambiar si se aplica al usuario en esa organización, abre sus ajustes generales y modifica la opción **Gestionado automáticamente**.

<a id="pruebas-idp"></a>
## Probar el inicio de sesión

En la pestaña **Prueba** del proveedor de identidad, crea un enlace de prueba y ábrelo con una cuenta del proveedor, o compártelo con quien hará la prueba.
El panel muestra el resultado tras el inicio de sesión. El enlace permite una sola prueba en las 24 horas siguientes.
