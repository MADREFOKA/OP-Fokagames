# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org)
(once the project is accepted into the SignPath Foundation open-source program; until then the Windows installer is unsigned).

## What is signed

Only the Windows installer `OP-Fokagames-Setup-X.Y.Z.exe` published in [Releases](https://github.com/MADREFOKA/OP-Fokagames/releases).
It is built by GitHub Actions (`.github/workflows/instalador.yml`) from a `vX.Y.Z` tag of this public repository, on GitHub-hosted runners.
Nothing built on a personal computer is ever signed.

## Team roles

| Role | Who |
| --- | --- |
| Committers and reviewers | [Madrefoka (@MADREFOKA)](https://github.com/MADREFOKA) |
| Approvers (approve every signing request by hand) | [Madrefoka (@MADREFOKA)](https://github.com/MADREFOKA) |

All team members use multi-factor authentication on GitHub and SignPath.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.
What it connects to, and why:

- `madrefoka.github.io` — downloads the public One Piece data (`datos.json`) and serves the phone page for players.
- `github.com` — checks for and downloads new versions of the app (can be turned off in Inicio → App).
- Twitch and Kick — only when the streamer connects their chat; tokens are stored encrypted on the PC.
- PeerJS (`0.peerjs.com` by default) — only while the players' room is open, to connect phones from outside the local network.

No telemetry, analytics or personal data is collected.
