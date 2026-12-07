package com.scotterotty.localweather;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import androidx.core.app.ActivityCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    // Also called by BridgeActivity on a cold start with the launch intent.
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (saveSpotifyRedirect(intent) && getBridge() != null) getBridge().triggerWindowJSEvent("spotifyAuth");
    }

    @Override
    public void onResume() {
        super.onResume();
        if (!"com.scotterotty.localweather".equals(getPackageName())) return;
        // Weather alert notifications: on by default for watches and warnings. Android 13+ shows its "Allow
        // notifications?" prompt once; after that it's Settings > Apps > Sunnyloha > Notifications.
        if (AlertWorker.shouldAskPermission(this)) {
            ActivityCompat.requestPermissions(this, new String[]{"android.permission.POST_NOTIFICATIONS"}, 41);
        }
        AlertWorker.sync(this);
    }

    @Override
    public void onPause() {
        super.onPause();
        // The Chores app (same code, its own app id) has its own widget and no Weather DJ. Redraw the Chores widget now and
        // again shortly after, since the page saves its latest checkmarks a moment after the tap.
        if (!"com.scotterotty.localweather".equals(getPackageName())) {
            ChoresWidget.refreshAll(this);
            final Context app = getApplicationContext();
            new Handler(Looper.getMainLooper()).postDelayed(() -> ChoresWidget.refreshAll(app), 1500);
            return;
        }
        // The app may have just found a new location or changed units; bring the widget up to date.
        // Fetch directly rather than queueing a job: Battery Saver can hold jobs back for hours.
        if (WidgetUpdateWorker.hasWidgets(this)) WidgetRefreshReceiver.updateAsync(this, null);
        // Weather DJ may have been turned on or off.
        SpotifyDjWorker.sync(this);
        // Alert notifications may have been turned on or off in Settings.
        AlertWorker.sync(this);
    }

    /** Spotify sends you back to com.scotterotty.localweather://spotify?code=...; hand the code to the web app (dj.js). */
    private boolean saveSpotifyRedirect(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        if (data == null || !"com.scotterotty.localweather".equals(data.getScheme()) || !"spotify".equals(data.getHost())) return false;
        try {
            JSONObject o = new JSONObject();
            o.put("code", data.getQueryParameter("code"));
            o.put("state", data.getQueryParameter("state"));
            o.put("error", data.getQueryParameter("error"));
            getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit().putString("lw.djAuth", o.toString()).apply();
            intent.setData(null);   // so a later restart doesn't replay an old sign-in
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
