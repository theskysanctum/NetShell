// Package netstar exposes the launcher's existing web files to the Wails shell.
//
// The files live in their original places (src/, vendor/netstar-core/src/theme)
// and are embedded from here, so there is one copy of every page, style and
// script. The Electron build keeps using the same files.
package netstar

import (
	"embed"
	"io/fs"
)

//go:embed all:src
//go:embed all:vendor/netstar-core/src/theme
//go:embed assets/tray.png
var files embed.FS

// WebFiles returns the file system served by the Wails asset handler.
func WebFiles() fs.FS {
	return files
}

// TrayIcon returns the tray and application icon.
func TrayIcon() []byte {
	icon, _ := files.ReadFile("assets/tray.png")
	return icon
}
