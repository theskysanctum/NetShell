package gaming

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"

	"github.com/theskysanctum/netstar-launcher/internal/core/deps"
	"github.com/theskysanctum/netstar-launcher/internal/core/storefile"
)

const (
	errBraveNeeded  = "Brave Browser is required for web apps."
	errNotInstalled = "That app is not installed."
	errWebGameGone  = "That web game is not here."
	errNoLauncher   = "Starting programs is not available in the Wails shell yet."
)

// Service lists the Gaming tab's launchers and web games and starts them.
type Service struct {
	d     *deps.Deps
	icons *webIcons

	mu       sync.Mutex
	snapshot map[string]map[string]any

	shortcutsOnce sync.Once
	shortcuts     []shortcut
}

type shortcut struct {
	Name   string
	Target string
}

type programEntry struct {
	Name   string
	Target string
	Icon   string
}

// New returns the gaming service for the given platform dependencies.
func New(d *deps.Deps) *Service {
	if d == nil {
		d = &deps.Deps{}
	}
	return &Service{d: d, icons: newWebIcons(d.ProfileDir)}
}

// List returns the launcher stores and shipped web games, with the same field
// names and order as electron/gaming.js. Adult stores and games are left out
// when parentalOpen is false.
func (s *Service) List(parentalOpen bool) map[string]any {
	programs := s.programEntries()
	shortcuts := s.startMenuShortcuts()

	games := make([]map[string]any, 0, len(catalogStores))
	for _, entry := range catalogStores {
		if entry.Adult && !parentalOpen {
			continue
		}
		target := ""
		icon := ""
		if added, ok := inApps(entry, programs); ok {
			target = added.Target
			icon = added.Icon
		} else {
			for _, pattern := range entry.Paths {
				candidate := expandEnv(pattern)
				if candidate != "" && exists(candidate) {
					target = candidate
					break
				}
			}
			if target == "" {
				target = shortcutFor(entry, shortcuts)
			}
		}
		// A bundled logo wins over the executable's icon, as on Electron. The
		// Wails shell has no executable icon reader, so a launcher without a
		// bundled mark falls back to its shop's favicon or initial.
		if entry.Icon != "" {
			icon = entry.Icon
		}
		if icon == "" && entry.URL != "" {
			icon = s.icons.storeFavicon(entry.URL, entry.Name)
		}
		games = append(games, map[string]any{
			"id":       entry.ID,
			"name":     entry.Name,
			"target":   target,
			"url":      entry.URL,
			"adult":    entry.Adult,
			"category": entry.Category,
			"icon":     icon,
		})
	}

	webGames := make([]map[string]any, 0, len(catalogWebGames))
	for _, entry := range catalogWebGames {
		if entry.Adult && !parentalOpen {
			continue
		}
		icon := s.icons.favicon(entry.URL)
		if icon == "" {
			icon = letterIcon(entry.Name, entry.URL)
		}
		webGames = append(webGames, map[string]any{
			"id":       "web:" + entry.ID,
			"kind":     "web",
			"builtin":  true,
			"name":     entry.Name,
			"url":      entry.URL,
			"category": entry.Category,
			"adult":    entry.Adult,
			"icon":     icon,
		})
	}

	snapshot := make(map[string]map[string]any, len(games))
	for _, game := range games {
		if id, ok := game["id"].(string); ok {
			snapshot[id] = game
		}
	}
	s.mu.Lock()
	s.snapshot = snapshot
	s.mu.Unlock()

	return map[string]any{"games": games, "webGames": webGames}
}

// Launch starts a launcher tile or web game by the id from List. A storefront
// without its client installed opens its shop address instead.
func (s *Service) Launch(id string) map[string]any {
	key := strings.TrimSpace(id)
	if strings.HasPrefix(key, "web:") {
		for _, entry := range catalogWebGames {
			if "web:"+entry.ID == key {
				return s.launchURL(entry.URL)
			}
		}
		return map[string]any{"ok": false, "error": errWebGameGone}
	}

	game, ok := s.lookup(key)
	if !ok {
		// The page normally asks for the list before a click; build it once so a
		// launch still works when it did not.
		s.List(false)
		game, ok = s.lookup(key)
	}
	if !ok {
		return map[string]any{"ok": false, "error": errNotInstalled}
	}
	target, _ := game["target"].(string)
	shopURL, _ := game["url"].(string)
	name, _ := game["name"].(string)
	if target == "" && shopURL != "" {
		return s.launchURL(shopURL)
	}
	if target == "" {
		return map[string]any{"ok": false, "error": name + " is not installed here."}
	}
	return s.launchFile(target)
}

func (s *Service) lookup(id string) (map[string]any, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	game, ok := s.snapshot[id]
	return game, ok
}

func (s *Service) launchFile(target string) map[string]any {
	if s.d.LaunchFile == nil {
		return map[string]any{"ok": false, "error": errNoLauncher}
	}
	if err := s.d.LaunchFile(target, nil); err != nil {
		return map[string]any{"ok": false, "error": err.Error()}
	}
	return map[string]any{"ok": true}
}

func (s *Service) launchURL(rawURL string) map[string]any {
	if s.d.LaunchURL == nil {
		return map[string]any{"ok": false, "error": errBraveNeeded}
	}
	if err := s.d.LaunchURL(rawURL); err != nil {
		return map[string]any{"ok": false, "error": err.Error()}
	}
	return map[string]any{"ok": true}
}

// programEntries reads the hand-added programs in programs.json. The Electron
// launcher asks programs.list(); the stored entries are the ones that can name
// a launcher this catalog does not know, so the Go service reads them directly.
func (s *Service) programEntries() []programEntry {
	raw := storefile.ReadJSON(filepath.Join(s.d.ProfileDir, "programs.json"), nil)
	var list []any
	switch value := raw.(type) {
	case []any:
		list = value
	case map[string]any:
		if arr, ok := value["programs"].([]any); ok {
			list = arr
		}
	}
	entries := make([]programEntry, 0, len(list))
	for _, item := range list {
		entry, ok := item.(map[string]any)
		if !ok {
			continue
		}
		target, _ := entry["target"].(string)
		if target == "" {
			continue
		}
		name, _ := entry["name"].(string)
		icon, _ := entry["icon"].(string)
		entries = append(entries, programEntry{Name: name, Target: target, Icon: icon})
	}
	return entries
}

func inApps(entry storeEntry, list []programEntry) (programEntry, bool) {
	names := make(map[string]bool, len(entry.Names))
	for _, name := range entry.Names {
		names[strings.ToLower(name)] = true
	}
	for _, program := range list {
		name := strings.ToLower(strings.TrimSpace(program.Name))
		if names[name] {
			return program, true
		}
		base := filepath.Base(program.Target)
		base = strings.TrimSuffix(base, filepath.Ext(base))
		if base != "" && base != "." && names[strings.ToLower(base)] {
			return program, true
		}
	}
	return programEntry{}, false
}

func (s *Service) startMenuShortcuts() []shortcut {
	s.shortcutsOnce.Do(func() {
		for _, dir := range startMenuDirs() {
			s.walkShortcuts(dir, 0)
		}
	})
	return s.shortcuts
}

// walkShortcuts walks a Start Menu Programs folder the way electron/gaming.js
// does: four folder levels deep, one entry per .lnk. The Wails shell cannot
// read a shortcut's target without a platform call, so the shortcut itself is
// the target the platform launcher opens.
func (s *Service) walkShortcuts(dir string, depth int) {
	if depth > 4 {
		return
	}
	items, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	for _, item := range items {
		full := filepath.Join(dir, item.Name())
		if item.IsDir() {
			s.walkShortcuts(full, depth+1)
			continue
		}
		ext := filepath.Ext(item.Name())
		if !strings.EqualFold(ext, ".lnk") {
			continue
		}
		name := strings.ToLower(strings.TrimSpace(strings.TrimSuffix(item.Name(), ext)))
		s.shortcuts = append(s.shortcuts, shortcut{Name: name, Target: full})
	}
}

func startMenuDirs() []string {
	dirs := []string{}
	if appData := os.Getenv("APPDATA"); appData != "" {
		dirs = append(dirs, filepath.Join(appData, "Microsoft", "Windows", "Start Menu", "Programs"))
	}
	programData := os.Getenv("ProgramData")
	if programData == "" {
		programData = `C:\ProgramData`
	}
	dirs = append(dirs, filepath.Join(programData, "Microsoft", "Windows", "Start Menu", "Programs"))
	return dirs
}

func shortcutFor(entry storeEntry, shortcuts []shortcut) string {
	for _, item := range shortcuts {
		for _, name := range entry.Names {
			if item.Name == strings.ToLower(name) {
				return item.Target
			}
		}
	}
	return ""
}

var envPattern = regexp.MustCompile(`%([^%]+)%`)

// expandEnv fills %NAME% from the environment and leaves unknown names alone,
// as gaming.js expand() does.
func expandEnv(value string) string {
	out := envPattern.ReplaceAllStringFunc(value, func(match string) string {
		name := match[1 : len(match)-1]
		if value, ok := os.LookupEnv(name); ok {
			return value
		}
		return match
	})
	// The catalog paths use Windows separators; on other systems turn them into
	// the native separator so an expanded path still resolves.
	if os.PathSeparator != '\\' {
		out = strings.ReplaceAll(out, `\`, "/")
	}
	return out
}

func exists(target string) bool {
	if target == "" {
		return false
	}
	_, err := os.Stat(target)
	return err == nil
}
