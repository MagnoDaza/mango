# Cuenta única y directorio de servicios

Con esta guía, tus usuarios inician sesión una vez con **Pocket ID** y las apps que usan el directorio de Mango (como «Servicios Mango» para Android) saben qué servicios tienen y en qué dirección, local o pública.

Necesitas Mango ya instalado ([instalar-en-vps.md](instalar-en-vps.md)). En los ejemplos el dominio es `example.com`.

## 1. Instalar Pocket ID

Añade al `docker-compose.yml` de Mango:

```yaml
  pocket-id:
    image: ghcr.io/pocket-id/pocket-id:v2.19.3
    container_name: pocket-id
    restart: unless-stopped
    env_file: pocket-id.env
    environment:
      - APP_URL=https://id.example.com
      - TRUST_PROXY=true
      - ANALYTICS_DISABLED=true
    volumes:
      - ./pocket-id-data:/app/data
```

Crea `pocket-id.env` con una clave propia (no la compartas):

```bash
echo "ENCRYPTION_KEY=$(openssl rand -hex 32)" > pocket-id.env
```

Publica `id.example.com` hacia `http://pocket-id:1411`. Puedes hacerlo como recurso de Mango, **sin** la autenticación de Mango activada, o con una ruta en la configuración dinámica de Traefik. Abre `https://id.example.com/setup` y crea el primer administrador con una clave de acceso (passkey).

## 2. Entrar a Mango con Pocket ID

1. En Pocket ID → *OIDC Clients* → crea **«Mango web»**:
   - URL de retorno: `https://mango.example.com/auth/idp/1/oidc/callback`, tal cual. El `1` es el número del proveedor en Mango: revísalo en el paso 2.
   - Genera un secreto.
2. En Mango → *Server Admin* → *Identity Providers* → *OIDC*:
   - URL de autorización: `https://id.example.com/authorize`
   - URL de token: `https://id.example.com/api/oidc/token`
   - Identificador: `sub`; correo: `email`; nombre: `name`
   - Alcances: `openid profile email`
   - Activa el alta automática y define a qué organización y rol entran los usuarios.
3. Cada usuario debe **entrar una vez** en la web de Mango con Pocket ID. Así Mango crea su usuario; hasta entonces, el directorio le responde «entra una vez en la web de Mango».

## 3. Registrar las apps

Por cada app que use el directorio (por ejemplo «Servicios Mango»), crea en Pocket ID un cliente:

- marcado como **público**, con **PKCE**;
- con la URL de retorno que indique la app.

Copia su *Client ID*.

Para «Servicios Mango», la URL de retorno es `com.magnodaza.mango.services:/oauth2redirect`.

## 4. Activar el directorio

En `config/config.yml` de Mango:

```yaml
mango_directory:
  issuer: https://id.example.com
  idp_id: 1                      # número del proveedor Pocket ID en Mango
  allowed_clients:
    - "<client id de Servicios Mango>"
  app_client_id: "<client id de Servicios Mango>"   # opcional: así la app solo pide la dirección de Mango
  services:                       # opcional, por dominio de recurso
    jellyfin.example.com:
      local_url: https://jellyfin.casa.example.com
      android_package: org.jellyfin.mobile
```

Reinicia Mango (`docker restart pangolin`). El directorio queda en `GET https://mango.example.com/api/v1/mango/directory`, con `Authorization: Bearer <access token de Pocket ID>`. Devuelve los recursos públicos a los que el usuario tiene acceso, con `publicUrl`, `localUrl` y `androidPackage`.

Las apps encuentran Pocket ID solas en `GET https://mango.example.com/api/v1/mango/directory/config`. No hace falta iniciar sesión, y responde `{ "issuer": "...", "clientId": "..." }`. `clientId` es el `app_client_id`, que debe estar también en `allowed_clients`.

Sin el bloque `mango_directory`, los dos endpoints responden 404.

- **Solo apps autorizadas:** solo se aceptan tokens emitidos por Pocket ID para un cliente de `allowed_clients`.
- **Dirección local:** `localUrl` es solo una pista para las apps. «Servicios Mango» solo la usa si es `https://` y su certificado es válido: así comprueba que responde tu servidor y no otro aparato con la misma IP. Nunca le envía los tokens de Pocket ID.

## 5. DNS dividido (opcional, recomendado)

Las apps que no usan el directorio, como la app oficial de Jellyfin, también pueden ir por la red local: basta con que, dentro de casa, `jellyfin.example.com` se resuelva a la IP local.

- **En el router o en el NAS** (por ejemplo AdGuard Home, Pi-hole o el DNS del router): añade un registro local `jellyfin.example.com → 192.168.1.2`. Pon como DNS del router ese servidor.
- **Fuera de casa:** el DNS público (Cloudflare) sigue apuntando al VPS.

Ojo con HTTPS: en casa, el navegador conectará directamente con el servicio. Para que el certificado sea válido, ese servicio, o un proxy en el NAS, debe servir HTTPS con un certificado para ese dominio. Si no, usa la dirección local solo en apps que acepten HTTP.
