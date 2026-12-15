# Registro de cambios de Mango

Qué cambia en cada versión del panel y de sus agentes. «Del original» son mejoras que llegan de Pangolin Community Edition, el proyecto del que deriva Mango. «De Mango» son cambios nuestros.

## v1.28.4-mango.2 · 2026-12-15

Basada en Pangolin 1.28.3.

**De Mango**

- Los textos, enlaces y mensajes de la edición comunitaria dicen Mango. La ayuda del panel lleva a [docs/ayuda.md](docs/ayuda.md).
- Se ocultan las funciones que solo existen en la edición de pago del original. Antes aparecían bloqueadas.
- Se quitan de la instalación de sitios las instrucciones para routers Advantech, que dependían de un paquete ajeno a Mango.
- Este registro de cambios.

**Agentes, del original**

- mango-newt v1.22.3 (newt 1.22.2): los servicios de Kubernetes pueden añadir destinos con nombre y sin índice a un recurso compartido.
- mango-olm v1.11.3 (olm 1.11.2): corrige respuestas DNS grandes, el DNS por TCP y las consultas DNS locales en Linux. También mejora el rendimiento.
- mango-cli v0.24.4 (cli 0.24.3): incluye los dos anteriores.
- mango-gerbil v1.6.1 (gerbil 1.6.1): corrige el control de tráfico cuando varias IP van agrupadas, acelera las conexiones y guarda la clave de WireGuard de forma que su propietario pueda leerla.

## v1.28.4-mango.1 · 2026-12-15

Basada en Pangolin 1.28.3.

**De Mango**

- Directorio de servicios: una app puede consultar a qué servicios tiene acceso cada persona.
- Cuenta única con Pocket ID. Guía en [docs/cuenta-unica.md](docs/cuenta-unica.md).

## v1.28.3 · 2026-12-09

Basada en Pangolin 1.28.3. Con mango-olm v1.11.2 (olm 1.11.1) y mango-cli v0.24.3.

**De Mango**

- Aviso semanal cuando el original publica una versión nueva.

## v1.28.2 · 2026-12-09

Primera versión de Mango, basada en Pangolin 1.28.2. Con mango-newt v1.22.2, mango-olm v1.11.1, mango-cli v0.24.2 y mango-gerbil v1.6.0.

**De Mango**

- Nombre, logotipo e imágenes propias.
- El panel y los agentes dejan de llamar a los servidores de Fossorial.
- Se sustituye código de WireGuard con licencia incompatible por uno propio.
- Guía para instalar Mango en un VPS.
