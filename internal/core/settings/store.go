// Package settings keeps the launcher's JSON stores.
//
// One writer owns each file. Writes land whole or not at all, the previous
// good copy stays beside the file as <name>.bak, and a read falls back to it
// when the main file is missing or broken.
package settings

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"sync"
)

// ProfileFolder is the profile folder used before the NetStar rename. It is
// kept so existing settings and user data keep working.
const ProfileFolder = "netstar-shell"

// SettingsFile is the launcher's own settings file inside the profile folder.
const SettingsFile = "settings.json"

// DefaultDir returns the NetStar profile folder for the current user.
func DefaultDir() (string, error) {
	base, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(base, ProfileFolder), nil
}

// Store is one JSON object store. All access goes through its mutex.
type Store struct {
	mu     sync.Mutex
	dir    string
	cache  map[string]any
	loaded bool
}

// New returns a store in dir. The folder is created on the first write.
func New(dir string) *Store {
	return &Store{dir: dir}
}

// Dir returns the folder that holds the store's files.
func (s *Store) Dir() string { return s.dir }

// File returns the path of the main JSON file.
func (s *Store) File() string { return filepath.Join(s.dir, SettingsFile) }

// Load returns a copy of the saved settings. A missing or unreadable file
// gives an empty map, never an error that stops the page from loading.
func (s *Store) Load() (map[string]any, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.loadLocked(); err != nil {
		return map[string]any{}, err
	}
	return clone(s.cache), nil
}

// Set merges patch into the saved settings, writes the result, and returns a
// copy of the merged values. The in-memory copy changes even when the write
// fails, so the choice still applies for this session.
func (s *Store) Set(patch map[string]any) (map[string]any, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.cache == nil {
		s.cache = map[string]any{}
	}
	for key, value := range patch {
		s.cache[key] = value
	}
	s.loaded = true
	merged := clone(s.cache)
	if err := s.writeLocked(merged); err != nil {
		return merged, err
	}
	return merged, nil
}

func (s *Store) loadLocked() error {
	if s.loaded {
		return nil
	}
	s.loaded = true
	s.cache = map[string]any{}
	file := s.File()
	for _, candidate := range []string{file, file + ".bak"} {
		data, err := os.ReadFile(candidate)
		if err != nil {
			continue
		}
		var value map[string]any
		if json.Unmarshal(data, &value) == nil && value != nil {
			s.cache = value
			return nil
		}
	}
	return nil
}

func (s *Store) writeLocked(value map[string]any) error {
	if err := os.MkdirAll(s.dir, 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(value, "", "  ")
	if err != nil {
		return err
	}
	data = append(data, '\n')
	file := s.File()
	temp := filepath.Join(s.dir, "."+SettingsFile+"."+itoa(os.Getpid())+".tmp")
	if err := os.WriteFile(temp, data, 0o644); err != nil {
		return err
	}
	defer os.Remove(temp)
	if err := copyFile(file, file+".bak"); err != nil && !errors.Is(err, os.ErrNotExist) {
		// No previous good copy yet, or it cannot be kept; the new file still lands whole.
		_ = err
	}
	return os.Rename(temp, file)
}

func copyFile(from, to string) error {
	data, err := os.ReadFile(from)
	if err != nil {
		return err
	}
	return os.WriteFile(to, data, 0o644)
}

func clone(source map[string]any) map[string]any {
	out := make(map[string]any, len(source))
	for key, value := range source {
		out[key] = value
	}
	return out
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var digits []byte
	for n > 0 {
		digits = append([]byte{byte('0' + n%10)}, digits...)
		n /= 10
	}
	return string(digits)
}
