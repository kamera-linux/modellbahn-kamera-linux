# 📋 CHANGELOG – Modellbahn Kamera Manager

Alle Änderungen pro Version. Neue Einträge kommen unter **[Unreleased]**; beim Release
wird daraus automatisch ein Versionsabschnitt (siehe „Release“ im README).
Versionen nach [Semantic Versioning](https://semver.org/lang/de/).

## [Unreleased]

### 🔧 Sonstiges
- Issue-Vorlagen für Fehler, Funktionswünsche und Fragen
- Screenshots im README auf dem Stand von v1.3.0, neu: Bildeinstellungen
- README: Kamerawagen zum Selberdrucken – Druckmodell auf MakerWorld, Bauteile und Foto

## [1.3.0] - 2026-12-29 – Bildeinstellungen pro Wagen

### 🆕 Neu
- Bildeinstellungen pro Wagen wie bei der Vogel-Kamera: fester Fokus, Belichtung (EV), Weißabgleich,
  Helligkeit, Kontrast, Sättigung, Schärfe und Gain. Sie werden in `devices.json` gespeichert und
  gelten für Fotos, Videos, Gruppenaufnahmen und Zeitpläne
- Schnellauswahl der Videodauer um 2, 3, 4 und 10 Minuten ergänzt

## [1.2.2] - 2026-11-18 – Mikrofontest mit automatischer Verstärkung

### 🐛 Behoben
- „Mikrofon testen“ mit `AUDIO_GAIN=auto` brach nach 11 s ab; der Test misst dann den Pegel ohne
  automatische Anpassung

## [1.2.1] - 2026-11-18 – Ton für lange Videos, Mikrofon-Verstärkung

### 🆕 Neu
- Fertiges Image von GitHub verwenden statt selbst zu bauen: `docker-compose.image.yml`
  (in `.env`: `COMPOSE_FILE=docker-compose.yml:docker-compose.image.yml`, optional `MANAGER_TAG`)
- Verstärkung für leise Mikrofone: `AUDIO_GAIN` in `.env` – fester Wert in dB (z.B. `30`, mit
  Limiter gegen Übersteuern) oder `auto` (automatische Pegelanpassung). Gilt auch für „Mikrofon testen“

### 🐛 Behoben
- Videos ab ca. 2,5 Minuten mit verlorenen Bildern: Nachbearbeitung brach ab
  (`timeout` muss eine ganze Zahl sein), das Video blieb ohne Ton und mit variabler Bildrate

### 🔧 Sonstiges
- typescript-eslint 8.73: zieht minimatch 11 statt 10 (GHSA-g3hv-75wg-m249, nur Entwicklung)
- GitHub Actions auf Versionen mit Node.js 24 aktualisiert (checkout v7, setup-node v7, Docker-Actions v4/v7)

## [1.2.0] - 2026-11-10 – Gruppenaufnahme, Monitoring & Sicherheit

### 🆕 Neu
- **Gruppenaufnahme mit Ton:** alle Kamerawagen starten gleichzeitig, das Mikrofon des Servers
  (PulseAudio/PipeWire oder ALSA) wird in jedes Video gemischt
- **Automatischer Abgleich der Kamera-Skripte** mit Selbsttest; nur Wagen mit Status „bereit“ nehmen auf
- **Monitoring mit Prometheus und Grafana:** Dashboard „Modellbahn Kamera“ mit Erreichbarkeit,
  Aufnahmen, verlorenen Frames, Speicherplatz und optional den Systemwerten der Pis
- Videos mit verlorenen Frames werden auf konstante 30 fps neu kodiert (für Kdenlive & Co.)
- Oberfläche im Stil der Vogel-Kamera, Lok-Logo, Favicon, Link zu Grafana
- Automatisiertes Release-Management (CHANGELOG, Versionsnummern, Tags, GitHub-Releases, Docker-Images)

### 🔒 Sicherheit
- CSRF-Schutz: schreibende Anfragen aus dem Browser nur von derselben Adresse
- Sicherheits-Header (`nosniff`, `X-Frame-Options`, `frame-ancestors`, `Referrer-Policy`)
- Abhängigkeiten aktualisiert (vite 8, vitest 4), `uuid` durch `crypto.randomUUID` ersetzt

### 🔧 Sonstiges
- Deploy-Skript für den Raspberry Pi 5 ohne persönliche Standardwerte (`RPI5_HOST`, `RPI5_USER`)
- Screenshots der Oberfläche und des Grafana-Dashboards im README

## [1.1.0] - 2026-11-08 – Erste Version

- Zentrale Web-Oberfläche für die Kamerawagen (Raspberry Pi Zero 2 W) mit Steuerung per SSH
- Fotos und Videos pro Wagen, Zeitpläne, Rotation, Autofokus/HDR/ROI, Galerie mit Vorschaubildern
- Login per HTTP Basic Auth, Host-Key-Pinning, Docker-Image für amd64 und arm64
