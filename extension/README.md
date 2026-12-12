# YouTube Tools Hub — Companion Chrome Extension (MV3)

Optional lightweight Chrome Extension built for the Chrome Web Store (**DR 96** ecosystem) while keeping `www.youtubetoolshub.com` **100% extension-free** for web users.

## Packaging for Chrome Web Store Upload

Run from the repo root in PowerShell to create `dist/youtubetoolshub-extension-v1.0.0.zip`:

```powershell
New-Item -ItemType Directory -Force dist | Out-Null
Compress-Archive -Path extension/manifest.json,extension/popup.html,extension/popup.css,extension/popup.js,extension/icons -DestinationPath dist/youtubetoolshub-extension-v1.0.0.zip -Force
```

## Chrome Web Store Listing Details

- **Name:** `YouTube Tools Hub — Thumbnail, Tags & RPM`
- **Summary (<= 132 chars):** `1-click HD thumbnail preview, hidden SEO tag inspector, transcript extractor, and 52-country AdSense RPM calculator.`
- **Official Homepage / Website:** `https://www.youtubetoolshub.com`
- **Privacy Policy:** `https://www.youtubetoolshub.com/privacy-policy`
- **Support URL:** `https://www.youtubetoolshub.com/contact`
- **Permissions Justification (`activeTab`):**
  > Used strictly on click to read the current YouTube tab URL (`watch?v=`, `/shorts/`, or `@handle`) so the extension can display a public thumbnail preview from `i.ytimg.com` and open matching free creator utilities on `youtubetoolshub.com`. No background tracking, cookies, or user data collection occur.
