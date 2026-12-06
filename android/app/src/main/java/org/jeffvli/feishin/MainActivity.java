package org.jeffvli.feishin;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Route the hardware/gesture back button into the web app first so it
        // can close overlays and navigate back through history. Only exit the
        // app when the renderer has nothing left to handle.
        getOnBackPressedDispatcher().addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        handleBackButton();
                    }
                });
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
        }
    }

    @Override
    public void onStop() {
        super.onStop();

        // When leaving the app (home screen, task switch), keep the process
        // alive with a foreground service if audio is playing, otherwise the
        // WebView renderer can be killed and playback stops.
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge
                    .getWebView()
                    .evaluateJavascript(
                            "(function(){"
                                    + "var els = document.querySelectorAll('audio,video');"
                                    + "for (var i = 0; i < els.length; i++) {"
                                    + "  if (!els[i].paused && !els[i].ended) return true;"
                                    + "}"
                                    + "return false;"
                                    + "})()",
                            (value) -> {
                                if ("true".equals(String.valueOf(value))) {
                                    startPlaybackService();
                                }
                            });
        }
    }

    @Override
    public void onRestart() {
        super.onRestart();
        stopService(new Intent(this, PlaybackService.class));
    }

    private void handleBackButton() {
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge
                    .getWebView()
                    .evaluateJavascript(
                            "window.__feishinHandleBack ? window.__feishinHandleBack() : false",
                            (value) -> {
                                if (!"true".equals(String.valueOf(value))) {
                                    finish();
                                }
                            });
            return;
        }

        finish();
    }

    private void startPlaybackService() {
        Intent intent = new Intent(this, PlaybackService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent);
        } else {
            startService(intent);
        }
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }
}
