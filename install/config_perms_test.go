package main

import (
	"os"
	"testing"
)

// config/config.yml holds server.secret and any SMTP/Postgres credentials, so
// the installer must not leave it readable by other local users.
func TestCreateConfigFilesProtectsConfigYml(t *testing.T) {
	t.Chdir(t.TempDir())

	cfg := Config{
		DashboardDomain:  "pangolin.example.com",
		BaseDomain:       "example.com",
		LetsEncryptEmail: "admin@example.com",
	}
	if err := createConfigFiles(cfg); err != nil {
		t.Fatal(err)
	}

	const path = "config/config.yml"
	info, err := os.Stat(path)
	if err != nil {
		t.Fatal(err)
	}
	if perm := info.Mode().Perm(); perm&0o077 != 0 {
		t.Errorf("%s mode = %o, want no group/other access", path, perm)
	}

	// Re-running over an existing world-readable file must tighten it too.
	if err := os.Chmod(path, 0o644); err != nil {
		t.Fatal(err)
	}
	if err := createConfigFiles(cfg); err != nil {
		t.Fatal(err)
	}
	info, err = os.Stat(path)
	if err != nil {
		t.Fatal(err)
	}
	if perm := info.Mode().Perm(); perm&0o077 != 0 {
		t.Errorf("after re-run %s mode = %o, want no group/other access", path, perm)
	}
}
