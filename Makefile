.PHONY: build-release build-sqlite build-postgresql build-arm build-x86 dev-build-sqlite dev-build-pg test clean

IMAGE := ghcr.io/magnodaza/mango

CREATED := $(shell date -u +"%Y-%m-%dT%H:%M:%SZ")
REVISION := $(shell git rev-parse HEAD 2>/dev/null || echo "unknown")
OCI_ARGS = --build-arg REVISION=$(REVISION) --build-arg CREATED=$(CREATED)

build-release: build-sqlite build-postgresql

build-sqlite:
	@test -n "$(tag)" || { echo "Usage: make build-release tag=<version>" >&2; exit 1; }
	docker buildx build \
		--build-arg BUILD=oss \
		--build-arg DATABASE=sqlite \
		--build-arg VERSION=$(tag) $(OCI_ARGS) \
		--platform linux/amd64,linux/arm64 \
		--tag $(IMAGE):$(tag) \
		--tag $(IMAGE):latest \
		--push .

build-postgresql:
	@test -n "$(tag)" || { echo "Usage: make build-release tag=<version>" >&2; exit 1; }
	docker buildx build \
		--build-arg BUILD=oss \
		--build-arg DATABASE=pg \
		--build-arg VERSION=$(tag) $(OCI_ARGS) \
		--platform linux/amd64,linux/arm64 \
		--tag $(IMAGE):$(tag)-postgresql \
		--tag $(IMAGE):postgresql-latest \
		--push .

build-arm:
	docker buildx build $(OCI_ARGS) --platform linux/arm64 -t $(IMAGE):latest .

build-x86:
	docker buildx build $(OCI_ARGS) --platform linux/amd64 -t $(IMAGE):latest .

dev-build-sqlite:
	docker build $(OCI_ARGS) --build-arg DATABASE=sqlite -t $(IMAGE):latest .

dev-build-pg:
	docker build $(OCI_ARGS) --build-arg DATABASE=pg -t $(IMAGE):postgresql-latest .

test:
	docker run -it -p 3000:3000 -p 3001:3001 -p 3002:3002 -v ./config:/app/config $(IMAGE):latest

clean:
	docker rmi $(IMAGE):latest
