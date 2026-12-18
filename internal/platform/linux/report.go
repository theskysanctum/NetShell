// Package linux is the thin Linux adapter. It reports what the Linux
// implementation provides; OS calls live here and are not made anywhere else.
package linux

// Capabilities reports the Linux feature set. Wayland limits focus and input
// injection; those stay false until the specific adapter is in place.
func Capabilities() map[string]bool {
	return map[string]bool{
		"tray":              true,
		"global-hotkey":     true,
		"single-instance":   true,
		"fullscreen":        true,
		"clipboard":         true,
		"file-dialog":       true,
		"foreground-window": false,
		"input-injection":   false,
		"virtual-pad":       false,
		"system-controls":   false,
	}
}
