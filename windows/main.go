//go:build windows

// Windows UI host. Only static resources are unpacked by this launcher.
// No listening socket, localhost bridge, document path arguments or updater.
package main

import (
	"bytes"
	"compress/gzip"
	_ "embed"
	"io"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

//go:embed app.gz
var payload []byte

func alert(message string) {
	title, _ := syscall.UTF16PtrFromString("BriefVeil")
	msg, _ := syscall.UTF16PtrFromString(message)
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(msg)), uintptr(unsafe.Pointer(title)), 0x10)
}
func main() {
	var edge string
	for _, key := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		root := os.Getenv(key)
		if !filepath.IsAbs(root) {
			continue
		}
		p := filepath.Join(root, "Microsoft", "Edge", "Application", "msedge.exe")
		if info, e := os.Stat(p); e == nil && info.Mode().IsRegular() {
			edge = p
			break
		}
	}
	if edge == "" {
		alert("Microsoft Edge is required for this Windows pilot. Ask IT to check the installation.")
		return
	}
	base := os.Getenv("LOCALAPPDATA")
	if !filepath.IsAbs(base) || len(filepath.VolumeName(base)) != 2 {
		alert("A local Windows profile is required.")
		return
	}
	dir, e := os.MkdirTemp(base, "BriefVeil-session-")
	if e != nil {
		alert("A temporary local workspace could not be created.")
		return
	}
	defer os.RemoveAll(dir)
	r, e := gzip.NewReader(bytes.NewReader(payload))
	if e != nil {
		alert("The application package is damaged.")
		return
	}
	body, e := io.ReadAll(r)
	r.Close()
	entry := filepath.Join(dir, "BriefVeil.html")
	if e != nil || os.WriteFile(entry, body, 0600) != nil {
		alert("Could not prepare the local application.")
		return
	}
	u := url.URL{Scheme: "file", Path: "/" + filepath.ToSlash(entry)}
	cmd := exec.Command(edge, "--app="+u.String(), "--user-data-dir="+filepath.Join(dir, "runtime"), "--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-background-networking", "--window-size=1360,860")
	if e := cmd.Run(); e != nil {
		alert("Edge could not open BriefVeil. Ask IT to check the local app policy.")
	}
}
