package media

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/binary"
	"encoding/hex"
	"sync"
	"time"
)

// Film is the film the player window shows: the file path, its title and the
// local URL the page says to play. The URL carries a one-use token instead of
// the path, so the page never sees the file's folder.
type Film struct {
	File  string `json:"file"`
	Title string `json:"title"`
	Src   string `json:"src"`
}

// Player is the state of the one film on screen. The entry point owns the
// window; this holds the film and a random token for the local stream.
type Player struct {
	mu      sync.Mutex
	open    bool
	token   string
	file    string
	title   string
	playing bool
	ended   bool
}

// NewPlayer returns an empty player state.
func NewPlayer() *Player { return &Player{} }

// Open puts a film on screen and returns its path, title and stream URL. A new
// token is made for every open, so an old URL stops working.
func (p *Player) Open(file, title string) Film {
	token := newToken()
	p.mu.Lock()
	p.open = true
	p.token = token
	p.file = file
	p.title = title
	p.playing = false
	p.ended = false
	p.mu.Unlock()
	return Film{File: file, Title: title, Src: "/media/film/" + token}
}

// Current returns the film on screen, or an empty Film when none is open.
func (p *Player) Current() Film {
	p.mu.Lock()
	defer p.mu.Unlock()
	if !p.open || p.token == "" {
		return Film{}
	}
	return Film{File: p.file, Title: p.title, Src: "/media/film/" + p.token}
}

// File returns the file behind a stream token while that token is current.
func (p *Player) File(token string) (string, bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if !p.open || p.token == "" || token == "" {
		return "", false
	}
	if subtle.ConstantTimeCompare([]byte(token), []byte(p.token)) != 1 {
		return "", false
	}
	return p.file, true
}

// SetState records what the page says the film is doing.
func (p *Player) SetState(playing, ended bool) {
	p.mu.Lock()
	if p.open {
		p.playing = playing
		p.ended = ended
	}
	p.mu.Unlock()
}

// IsOpen reports whether a film is open.
func (p *Player) IsOpen() bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.open
}

// State returns the film and what it is doing, as the phone's media remote reads it.
func (p *Player) State() map[string]any {
	p.mu.Lock()
	defer p.mu.Unlock()
	if !p.open {
		return map[string]any{
			"open": false, "file": "", "title": "", "playing": false, "ended": false,
		}
	}
	return map[string]any{
		"open": true, "file": p.file, "title": p.title, "playing": p.playing, "ended": p.ended,
	}
}

// Close clears the film and retires its stream token.
func (p *Player) Close() {
	p.mu.Lock()
	p.open = false
	p.token = ""
	p.file = ""
	p.title = ""
	p.playing = false
	p.ended = false
	p.mu.Unlock()
}

func newToken() string {
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		binary.LittleEndian.PutUint64(buf, uint64(time.Now().UnixNano()))
	}
	return hex.EncodeToString(buf)
}
