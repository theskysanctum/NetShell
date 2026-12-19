// Package deps holds the platform actions the portable core services need.
//
// Each portable service takes a *Deps. The entry point connects the actions to
// the real platform window and file dialogs, so no package under internal/core
// imports a GUI or an OS-only package. Tests pass small fakes.
package deps

import "io/fs"

// Deps holds the folders and platform callbacks shared by the core services.
type Deps struct {
	// ProfileDir is the launcher's profile folder (for example
	// %APPDATA%\netstar-shell on Windows).
	ProfileDir string
	// AppDataDir is the folder that holds the profile and the shared NetStar
	// folders (for example %APPDATA% on Windows).
	AppDataDir string
	// Assets is the embedded web tree, rooted where src/ and assets/ live.
	Assets fs.FS

	// LaunchFile starts a program or game file with its arguments. A nil
	// callback makes the action return "not available".
	LaunchFile func(path string, args []string) error
	// LaunchURL opens a web address in the Brave app window. A nil callback
	// makes the action return "not available".
	LaunchURL func(url string) error
	// OpenURL opens a web address in the user's default browser.
	OpenURL func(url string) error
	// OpenFolder opens a folder in the OS file manager.
	OpenFolder func(path string) error
	// PickFile shows the file picker. ok is false when the user cancels.
	PickFile func(title, button, start string) (path string, ok bool)
	// PickFolder shows the folder picker. ok is false when the user cancels.
	PickFolder func(title, button, start string) (path string, ok bool)
	// PickFolders shows the folder picker with more than one folder allowed.
	// ok is false when the user cancels or chooses nothing.
	PickFolders func(title, button, start string) (paths []string, ok bool)
}
