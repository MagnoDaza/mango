# Instalar Mango en un VPS

Mango corre en un VPS con IP pública. Tus equipos de casa (aunque estén detrás de CGNAT) se conectan a él con el agente `newt`, que abre el túnel hacia fuera, así que en casa no hace falta abrir puertos.

## 1. El VPS

- Linux con Docker (Debian 12 o Ubuntu 24.04 van bien). 1 vCPU y 1 GB de RAM bastan para empezar; 2 GB dan margen.
- IPv4 pública fija.
- Abre en el firewall del proveedor y del sistema:
  - TCP 80 y 443 (web y certificados de Let's Encrypt)
  - UDP 51820 (túneles de los sitios, newt)
  - UDP 21820 (clientes de dispositivo, olm)

## 2. DNS

Con `example.com` como dominio de ejemplo, crea en tu proveedor DNS registros A hacia la IP del VPS:

- `mango.example.com`: el panel.
- Cada aplicación que publiques, por ejemplo `jellyfin.example.com`, o un comodín como `*.example.com` si el dominio no tiene otros usos.

En Cloudflare, déjalos en «Solo DNS» (nube gris): Let's Encrypt valida por HTTP contra el VPS y el proxy de Cloudflare no deja pasar WireGuard.

## 3. Instalar

En el VPS, como root:

```sh
curl -fsSL https://raw.githubusercontent.com/MagnoDaza/mango/main/install/get-installer.sh | bash
./installer
```

El instalador pregunta la carpeta (por defecto `/opt/pangolin`), el dominio base (`example.com`), el del panel (`mango.example.com`) y un correo para Let's Encrypt. Contesta que sí a usar Gerbil: es el servidor WireGuard que reciben los túneles. Al final ofrece instalar Docker si falta y arrancar los contenedores.

Cuando el contenedor `pangolin` esté en marcha, saca el token de configuración de sus logs:

```sh
docker logs pangolin 2>&1 | grep -A2 "SETUP TOKEN"
```

Abre `https://mango.example.com/auth/initial-setup`, pega el token y crea la cuenta de administrador.

## 4. Conectar un equipo de casa

1. En el panel: **Sitios → Añadir sitio**, tipo Newt. El panel muestra el ID, el secreto y el comando.
2. En el equipo de casa (por ejemplo un NAS con Docker):

   ```yaml
   services:
     newt:
       image: ghcr.io/magnodaza/mango-newt:latest
       restart: unless-stopped
       environment:
         PANGOLIN_ENDPOINT: https://mango.example.com
         NEWT_ID: <id del panel>
         NEWT_SECRET: <secreto del panel>
   ```

3. Cuando el sitio salga «En línea», crea un recurso público (**Recursos públicos → Añadir**) con el subdominio y el destino de la LAN, por ejemplo `192.168.1.2:8096` para Jellyfin.

## 5. Comprobar

- `https://jellyfin.example.com` pide el login de Mango (si el recurso tiene SSO) y después muestra la aplicación.
- `docker logs pangolin` y `docker logs gerbil` en el VPS no deben mostrar errores de certificados ni de WireGuard.

Las variables de entorno `PANGOLIN_*` y el nombre del contenedor `pangolin` se mantienen a propósito: son el protocolo que comparten Mango y sus agentes.
