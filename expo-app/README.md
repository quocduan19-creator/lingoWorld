# LingoWorld in Expo Go

Expo Go runs React Native, so this app wraps the hosted LingoWorld web app in a WebView.
Enable GitHub Pages first (repo Settings > Pages > Source: GitHub Actions) so `APP_URL` in `App.js` works.

```bash
npx create-expo-app@latest lingoworld-go --template blank
cd lingoworld-go
npx expo install react-native-webview
# replace App.js with expo-app/App.js from this repo
npx expo start
```
Scan the QR code with Expo Go (Android) or the Camera app (iOS).

Notes: progress is saved in the WebView's storage. Text-to-speech works; speech recognition is not available in WebViews.
