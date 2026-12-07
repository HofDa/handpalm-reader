<img src="public/icon.svg" width="64" height="64" alt="Aurelia Noctis Icon">

# Aurelia Noctis – Das Orakel der verborgenen Linien

Eine moderne Web-App / PWA (React + TypeScript + Vite), mit der du deine Handfläche über die Kamera scannen (oder als Foto hochladen) und dir die Geheimnisse deiner Handlinien offenbaren lassen kannst – komplett lokal im Browser ohne Cloud-Upload oder API-Key.

## Features

- **Live-Kamera-Scanner**: Rück- & Frontkamera, Hand-Rahmen-Overlay (für linke & rechte Hand), Blitzlicht-Schalter (wenn unterstützt) sowie Echtzeit-Check für Licht, Fokus & Hand-Position.
- **Foto-Upload & Demo-Hände**: Funktioniert auch ohne Kamera per Bild-Upload oder mit 3 integrierten Demo-Händen zum sofortigen Ausprobieren.
- **Lokale Hand- & Linienerkennung**: Analysiert Hautregion, Handform (Element) und Handfalten (Herz-, Kopf-, Lebens-, Schicksals- und geheime Bonus-Linie) per Canvas-Bildverarbeitung direkt auf dem Gerät und zeichnet die Linien interaktiv über das Handfoto.
- **3 Stimmen des Orakels (jederzeit live umschaltbar)**:
  - **🌙 Mondschein** – klarsichtige Enthüllungen
  - **🔮 Hohepriesterin** – mächtige Prophezeiungen
  - **🔥 Schattenspiegel** – schonungslose Wahrheiten
- **Orakel-Karte teilen & speichern**: Exportiert deine Auswertung inkl. Handfoto und eingezeichneten Linien als schickes PNG-Bild.
- **Lokales Hand-Archiv**: Speichert vergangene Scans im Browser (`localStorage`), z. B. zum Vergleichen von linker & rechter Hand.

## Starten

```bash
npm install
npm run dev
```

Für Kamera-Zugriff auf dem Smartphone im lokalen Netzwerk am besten über HTTPS (oder `localhost`) öffnen.

## Tests & Build

```bash
npm test
npm run build
```
