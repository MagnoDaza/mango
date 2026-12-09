all: go-build-release

# Supply PANGOLIN_VERSION, GERBIL_VERSION and BADGER_VERSION via make or the environment.

LDFLAGS = -X main.pangolinVersion=$(PANGOLIN_VERSION) \
          -X main.gerbilVersion=$(GERBIL_VERSION) \
          -X main.badgerVersion=$(BADGER_VERSION)

go-build-release:
	@test -n "$(PANGOLIN_VERSION)" && test -n "$(GERBIL_VERSION)" && test -n "$(BADGER_VERSION)" || { \
		echo "PANGOLIN_VERSION, GERBIL_VERSION and BADGER_VERSION are required." >&2; exit 1; \
	}
	@echo "Building with versions - Mango: $(PANGOLIN_VERSION), Gerbil: $(GERBIL_VERSION), Badger: $(BADGER_VERSION)"
	CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags "$(LDFLAGS)" -o bin/installer_linux_amd64
	CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -ldflags "$(LDFLAGS)" -o bin/installer_linux_arm64

clean:
	rm -f bin/installer_linux_amd64
	rm -f bin/installer_linux_arm64

.PHONY: all go-build-release clean
