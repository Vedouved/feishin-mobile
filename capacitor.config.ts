import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
    android: {
        // Belt-and-braces for any remaining cross-origin http requests. Note that
        // this alone does NOT unblock mixed audio/video in modern Chromium; see
        // server.androidScheme below.
        allowMixedContent: true,
        // Apply status bar / nav bar / display cutout insets as WebView margins so
        // app content does not render underneath the system status bar.
        adjustMarginsForEdgeToEdge: 'force',
    },
    appId: 'org.jeffvli.feishin',
    appName: 'Feishin',
    server: {
        // Serve the app from http://localhost instead of https://localhost.
        // Chromium blocks (or auto-upgrades) http:// audio/video loaded from an
        // https:// page as mixed content, so LAN music servers served over plain
        // http would fail with MEDIA_ERR_SRC_NOT_SUPPORTED. An http origin lets
        // both http and https servers play.
        androidScheme: 'http',
    },
    webDir: 'out/web',
};

export default config;
