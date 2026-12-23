# WTASKS — source branding edition
Author / customization: lw_sanju
Base: Vikunja (upstream copyright and licenses retained).

This is a source-level branding pass, NOT a compiled Windows installer.
Changed desktop package name, product name, author, app ID, desktop icon.png,
and frontend logo assets. Internal API names and protocol remain upstream
for compatibility. Other upstream references remain; full branding and
standalone backend packaging still require work and testing.
The Electron desktop wrapper needs a running Vikunja-compatible server;
it does not by itself bundle the Go backend. See upstream desktop/README.md.
No build or runtime test has been performed.
