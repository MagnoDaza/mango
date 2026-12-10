# Mango

Mango es una plataforma autohospedada de acceso remoto. Combina un proxy inverso con control de acceso basado en la identidad y una VPN sobre WireGuard para conectar a los usuarios con aplicaciones y redes privadas.

Mango es un fork independiente de Pangolin Community Edition 1.28.2, la edición comunitaria que desarrolló Fossorial, Inc. El código de la edición comunitaria se distribuye bajo la licencia AGPL-3.0. Mango no está afiliado con Fossorial, Inc.

## Compilación

Ejecuta el siguiente comando desde la raíz del repositorio.

```sh
docker build --build-arg BUILD=oss .
```

La compilación `BUILD=oss` excluye todo el código de `server/private/`, que está bajo la Fossorial Commercial License.

Consulta [LICENSE](LICENSE) y [NOTICE](NOTICE) para conocer los términos de licencia y la procedencia del código.

## Instalar en un VPS

Sigue la guía [docs/instalar-en-vps.md](docs/instalar-en-vps.md).

Para iniciar sesión una sola vez con Pocket ID y dar a las apps la lista de servicios, sigue [docs/cuenta-unica.md](docs/cuenta-unica.md).
