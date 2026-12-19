package main

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/theskysanctum/netstar-launcher/internal/core/media"
)

func TestSelectionResult(t *testing.T) {
	if path, ok := selectionResult("/Applications/Game.app", nil); !ok || path != "/Applications/Game.app" {
		t.Fatalf("selectionResult success = %q, %v", path, ok)
	}
	if _, ok := selectionResult("", nil); ok {
		t.Fatalf("selectionResult empty path should be cancelled")
	}
	if _, ok := selectionResult("/Applications/Game.app", errors.New("dialog failed")); ok {
		t.Fatalf("selectionResult error should fail")
	}
}

func TestLauncherAssetsServesPageWithoutRedirect(t *testing.T) {
	handler := launcherAssets(nil)
	for _, path := range []string{"/src/desktop/", "/src/desktop/index.html", "/", "/index.html"} {
		req := httptest.NewRequest(http.MethodGet, "http://example.invalid"+path, nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("GET %s: status = %d, want 200", path, rec.Code)
		}
		if !strings.Contains(rec.Body.String(), "<title>NetStar Launcher</title>") {
			t.Fatalf("GET %s: response does not contain the launcher page", path)
		}
	}
}

func TestLauncherAssetsServesRelativeAssets(t *testing.T) {
	handler := launcherAssets(nil)
	for _, path := range []string{
		"/src/desktop/desktop.js",
		"/src/desktop/desktop.css",
		"/src/wails-bridge.js",
		"/src/ui-scale.js",
		"/src/menu/menu.css",
		"/src/player/",
		"/src/player/index.html",
		"/src/player/player.js",
		"/src/player/player-bridge.js",
		"/src/shared/media-title.js",
		"/vendor/netstar-core/src/theme/theme.css",
		"/vendor/netstar-core/src/theme/theme.js",
	} {
		req := httptest.NewRequest(http.MethodGet, "http://example.invalid"+path, nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("GET %s: status = %d, want 200", path, rec.Code)
		}
		if rec.Body.Len() == 0 {
			t.Fatalf("GET %s: empty body", path)
		}
	}
}

func TestFilmStreamUsesTokenAndRange(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "Film.mp4")
	body := "0123456789abcdef"
	if err := os.WriteFile(file, []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
	r := &runner{player: media.NewPlayer()}
	film := r.player.Open(file, "Film")
	token := strings.TrimPrefix(film.Src, "/media/film/")
	handler := launcherAssets(r)

	req := httptest.NewRequest(http.MethodGet, "http://example.invalid"+film.Src, nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || rec.Body.String() != body {
		t.Fatalf("GET film = %d %q", rec.Code, rec.Body.String())
	}
	if got := rec.Header().Get("Content-Type"); got != "video/mp4" {
		t.Fatalf("Content-Type = %q", got)
	}

	req = httptest.NewRequest(http.MethodGet, "http://example.invalid"+film.Src, nil)
	req.Header.Set("Range", "bytes=2-5")
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusPartialContent || rec.Body.String() != "2345" {
		t.Fatalf("Range film = %d %q", rec.Code, rec.Body.String())
	}

	for _, path := range []string{"/media/film/", "/media/film/wrong", "/media/film/" + token + "/x"} {
		req = httptest.NewRequest(http.MethodGet, "http://example.invalid"+path, nil)
		rec = httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusNotFound {
			t.Fatalf("GET %s = %d, want 404", path, rec.Code)
		}
	}

	r.player.Close()
	req = httptest.NewRequest(http.MethodGet, "http://example.invalid"+film.Src, nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("GET closed film = %d, want 404", rec.Code)
	}
}
