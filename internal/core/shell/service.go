// Package shell holds the launcher's portable shell service: the methods the
// page can call through Wails bindings. Window and process actions are
// callbacks that the entry point connects to the platform window, so this
// package has no Wails or OS dependency.
package shell

import (
	"log"
	"sync"

	"github.com/theskysanctum/netstar-launcher/internal/core/settings"
	"github.com/theskysanctum/netstar-launcher/internal/platform"
)

// Shell is the bound service behind the launcher page.
type Shell struct {
	store    *settings.Store
	version  string
	windowed bool
	caps     platform.Report
	profile  string

	// HideWindow puts the launcher away without quitting.
	HideWindow func()
	// QuitApp stops the launcher.
	QuitApp func()
	// PrefsChanged is called after settings are saved, so other readers hear it.
	PrefsChanged func(map[string]any)

	mu sync.Mutex
}

// New returns the shell service. store may be nil, which keeps settings in memory only.
func New(store *settings.Store, version string, windowed bool) *Shell {
	profile := ""
	if store != nil {
		profile = store.File()
	}
	return &Shell{
		store:    store,
		version:  version,
		windowed: windowed,
		caps:     platform.Current(),
		profile:  profile,
	}
}

// Info describes this build for the About pane.
type Info struct {
	Name      string `json:"name"`
	Version   string `json:"version"`
	Platform  string `json:"platform"`
	Arch      string `json:"arch"`
	Engine    string `json:"engine"`
	Electron  string `json:"electron"`
	Windowed  bool   `json:"windowed"`
	BarHeight int    `json:"barHeight"`
	Profile   string `json:"profile"`
}

// Info returns the build and platform details shown in About.
func (s *Shell) Info() Info {
	return Info{
		Name:      "NetStar Launcher",
		Version:   s.version,
		Platform:  s.caps.OS,
		Arch:      s.caps.Arch,
		Engine:    "Wails v3",
		Electron:  "",
		Windowed:  s.windowed,
		BarHeight: 0,
		Profile:   s.profile,
	}
}

// Capabilities tells the page which system features this platform supports.
func (s *Shell) Capabilities() platform.Report {
	return s.caps
}

// Prefs returns the saved settings. The page merges them over its defaults.
func (s *Shell) Prefs() map[string]any {
	if s.store == nil {
		return map[string]any{}
	}
	saved, _ := s.store.Load()
	if saved == nil {
		return map[string]any{}
	}
	return saved
}

// SetPrefs merges patch into the saved settings and returns the merged values.
func (s *Shell) SetPrefs(patch map[string]any) (map[string]any, error) {
	if patch == nil {
		patch = map[string]any{}
	}
	if s.store == nil {
		return patch, nil
	}
	merged, err := s.store.Set(patch)
	if s.PrefsChanged != nil {
		s.PrefsChanged(merged)
	}
	return merged, err
}

// Hide puts the launcher away; the tray icon and hotkey bring it back.
func (s *Shell) Hide() {
	if s.HideWindow != nil {
		s.HideWindow()
	}
}

// Quit stops the launcher completely.
func (s *Shell) Quit() {
	if s.QuitApp != nil {
		s.QuitApp()
	}
}

// Log writes a page-side problem to the launcher's log.
func (s *Shell) Log(message string) {
	log.Printf("netstar page: %s", message)
}
