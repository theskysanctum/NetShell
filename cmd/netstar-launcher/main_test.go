package main

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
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
	handler := launcherAssets()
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
	handler := launcherAssets()
	for _, path := range []string{
		"/src/desktop/desktop.js",
		"/src/desktop/desktop.css",
		"/src/wails-bridge.js",
		"/src/ui-scale.js",
		"/src/menu/menu.css",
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
