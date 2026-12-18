// Package shell holds the launcher's portable shell service: the methods the
// page can call through Wails bindings. Window and process actions are
// callbacks that the entry point connects to the platform window, so this
// package has no Wails or OS dependency.
package shell

import (
	"log"
	"sync"

	"github.com/theskysanctum/netstar-launcher/internal/core/apikeys"
	"github.com/theskysanctum/netstar-launcher/internal/core/gamingpaths"
	"github.com/theskysanctum/netstar-launcher/internal/core/launcherplace"
	"github.com/theskysanctum/netstar-launcher/internal/core/parental"
	"github.com/theskysanctum/netstar-launcher/internal/core/recents"
	"github.com/theskysanctum/netstar-launcher/internal/core/settings"
	"github.com/theskysanctum/netstar-launcher/internal/platform"
)

// Shell is the bound service behind the launcher page.
type Shell struct {
	version  string
	windowed bool
	caps     platform.Report

	settings *settings.Store
	keys     *apikeys.Store
	place    *launcherplace.Store
	recents  *recents.Store
	parental *parental.Store
	paths    *gamingpaths.Store

	// HideWindow puts the launcher away without quitting.
	HideWindow func()
	// QuitApp stops the launcher.
	QuitApp func()
	// PrefsChanged is called after settings are saved, so other readers hear it.
	PrefsChanged func(map[string]any)
	// ParentalChanged is called when the Adult section locks or opens.
	ParentalChanged func(unlocked bool)
	// ChooseFolder shows the platform folder picker and returns the chosen folder.
	// cancelled is true when the user closed the picker without choosing.
	ChooseFolder func(title, button, start string) (folder string, cancelled bool)

	mu sync.Mutex
}

// New returns the shell service for the given profile folder.
func New(profileDir string, version string, windowed bool) *Shell {
	s := &Shell{
		version:  version,
		windowed: windowed,
		caps:     platform.Current(),
		settings: settings.New(profileDir),
		keys:     apikeys.New(profileDir),
		place:    launcherplace.New(profileDir),
		recents:  recents.New(profileDir),
		paths:    gamingpaths.New(profileDir),
	}
	s.parental = parental.New(profileDir)
	s.parental.OnChange = func(unlocked bool) {
		if s.ParentalChanged != nil {
			s.ParentalChanged(unlocked)
		}
	}
	return s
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
		Profile:   s.settings.File(),
	}
}

// Capabilities tells the page which system features this platform supports.
func (s *Shell) Capabilities() platform.Report {
	return s.caps
}

// Prefs returns the cleaned settings. The page merges them over its defaults.
func (s *Shell) Prefs() map[string]any {
	return s.settings.Load()
}

// SetPrefs merges patch into the saved settings and returns the cleaned values.
func (s *Shell) SetPrefs(patch map[string]any) (map[string]any, error) {
	merged, err := s.settings.Set(patch)
	if s.PrefsChanged != nil {
		s.PrefsChanged(merged)
	}
	return merged, err
}

// ApiKeys returns the family's shared API keys from api.json.
func (s *Shell) ApiKeys() map[string]any {
	return s.keys.Get()
}

// SetApiKeys writes the whole shared key store and returns {ok, keys} or {ok, error}.
func (s *Shell) SetApiKeys(input map[string]any) map[string]any {
	return s.keys.Set(input)
}

// LauncherPlace returns the remembered tab and filters.
func (s *Shell) LauncherPlace() map[string]any {
	return s.place.Get()
}

// SetLauncherPlace saves the tab and filters the page just opened.
func (s *Shell) SetLauncherPlace(input map[string]any) map[string]any {
	return s.place.Set(input)
}

// Recents returns the recently opened entries, newest first.
func (s *Shell) Recents() []map[string]any {
	return s.recents.List()
}

// AddRecent puts one opened entry first in the recent list.
func (s *Shell) AddRecent(entry map[string]any) []map[string]any {
	return s.recents.Add(entry)
}

// ClearRecents empties the recent list.
func (s *Shell) ClearRecents() []map[string]any {
	return s.recents.Clear()
}

// GamingPaths returns the shared games and emulators folders.
func (s *Shell) GamingPaths() map[string]any {
	return s.paths.Describe()
}

// ChooseGamingPath shows the folder picker for a kind (roms, emulators or pool)
// and applies the choice.
func (s *Shell) ChooseGamingPath(kind string) map[string]any {
	title, button, start, ok := s.paths.Choose(kind)
	if !ok {
		return map[string]any{"ok": false, "error": "That is not a folder NetStar Launcher knows."}
	}
	if s.ChooseFolder == nil {
		return map[string]any{"ok": false, "error": "The folder picker is not available."}
	}
	folder, cancelled := s.ChooseFolder(title, button, start)
	if cancelled || folder == "" {
		return map[string]any{"ok": false, "cancelled": true}
	}
	return s.paths.Apply(kind, folder)
}

// RemoveGamingPool drops one pool folder from the shared paths.
func (s *Shell) RemoveGamingPool(folder string) map[string]any {
	return s.paths.RemovePool(folder)
}

// Parental returns the PIN state and whether the Adult section is open.
func (s *Shell) Parental() map[string]any {
	return s.parental.State()
}

// SetParental sets, changes or removes the PIN, or moves the hide switch.
func (s *Shell) SetParental(input map[string]any) map[string]any {
	if input == nil {
		input = map[string]any{}
	}
	return s.parental.Save(input)
}

// UnlockParental opens the Adult section for this session after a correct PIN.
func (s *Shell) UnlockParental(pin string) map[string]any {
	return s.parental.Unlock(pin)
}

// CheckParental checks a PIN without opening the Adult section.
func (s *Shell) CheckParental(pin string) map[string]any {
	return s.parental.Check(pin)
}

// LockParental closes the Adult section again.
func (s *Shell) LockParental() map[string]any {
	return s.parental.Lock()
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
