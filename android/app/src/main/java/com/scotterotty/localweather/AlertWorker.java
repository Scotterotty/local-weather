package com.scotterotty.localweather;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * Notifications for National Weather Service alerts (warnings, watches, advisories) at your location.
 * Checks every 15 minutes (and whenever the widget refreshes), and notifies once per alert. An update that only
 * extends or rewords an alert you already saw stays quiet; a watch that becomes a warning notifies again.
 * Setting "lw.alertNotify" (written by the web app's Settings): "off", "watches" (default: watches and warnings) or "all".
 */
public class AlertWorker extends Worker {
    private static final String PERIODIC = "lw-alerts-periodic";
    private static final String NOW = "lw-alerts-now";
    private static final String APP_PREFS = "CapacitorStorage";
    private static final String STATE = "lw-alerts";
    static final String CH_WARN = "alerts_warnings";
    static final String CH_OTHER = "alerts_watches";
    private static final String ASKED = "askedPermission";

    public AlertWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    static String setting(Context ctx) {
        String v = ctx.getSharedPreferences(APP_PREFS, Context.MODE_PRIVATE).getString("lw.alertNotify", "watches");
        return v == null ? "watches" : v;
    }

    static boolean enabled(Context ctx) {
        return "com.scotterotty.localweather".equals(ctx.getPackageName()) && !"off".equals(setting(ctx));
    }

    private static Constraints net() {
        return new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
    }

    /** Start or stop the 15-minute check to match the setting. Called when the app is opened and left. */
    static void sync(Context ctx) {
        WorkManager wm = WorkManager.getInstance(ctx);
        if (!enabled(ctx)) {
            wm.cancelUniqueWork(PERIODIC);
            return;
        }
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(AlertWorker.class, 15, TimeUnit.MINUTES).setConstraints(net()).build();
        wm.enqueueUniquePeriodicWork(PERIODIC, ExistingPeriodicWorkPolicy.KEEP, req);
        checkSoon(ctx);
    }

    /** One extra check now (the widget's refresh alarm also calls this, since alarms get through Battery Saver more often). */
    static void checkSoon(Context ctx) {
        if (!enabled(ctx)) return;
        OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(AlertWorker.class).setConstraints(net()).build();
        WorkManager.getInstance(ctx).enqueueUniqueWork(NOW, ExistingWorkPolicy.KEEP, req);
    }

    /** Android 13+ asks before an app may notify. Ask once, the first time the app opens with alerts on. */
    static boolean shouldAskPermission(Context ctx) {
        if (Build.VERSION.SDK_INT < 33 || !enabled(ctx)) return false;
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return false;
        SharedPreferences st = ctx.getSharedPreferences(STATE, Context.MODE_PRIVATE);
        if (st.getBoolean(ASKED, false)) return false;
        st.edit().putBoolean(ASKED, true).apply();
        return true;
    }

    @NonNull
    @Override
    public Result doWork() {
        try {
            check(getApplicationContext());
            return Result.success();
        } catch (Exception e) {
            return getRunAttemptCount() >= 2 ? Result.success() : Result.retry();
        }
    }

    /** 3 = warning, 2 = watch, 1 = advisory, 0 = statements and everything else. */
    static int level(String event) {
        String e = event == null ? "" : event.toLowerCase(Locale.US);
        if (e.endsWith("warning") || e.contains("emergency")) return 3;
        if (e.endsWith("watch")) return 2;
        if (e.endsWith("advisory")) return 1;
        return 0;
    }

    /** The same plain-language meaning the app shows under "What do advisories, watches and warnings mean?". */
    static String meaning(String event) {
        switch (level(event)) {
            case 3: return "A warning means it's happening or about to. Take action now.";
            case 2: return "A watch means conditions are right for it. Be ready, and keep an eye out for a warning.";
            case 1: return "An advisory means be careful. It could be a hassle or mildly dangerous.";
            default: return "An official notice from the National Weather Service.";
        }
    }

    static void check(Context ctx) throws Exception {
        if (!enabled(ctx)) return;
        double[] loc = WidgetUpdateWorker.location(ctx);
        if (loc == null) return;
        int min = "all".equals(setting(ctx)) ? 0 : 2;
        // NWS only covers the US; elsewhere this fails and we simply try again next time.
        JSONArray feats = WidgetUpdateWorker.get(String.format(Locale.US,
            "https://api.weather.gov/alerts/active?status=actual&point=%.4f,%.4f", loc[0], loc[1])).getJSONArray("features");

        SharedPreferences st = ctx.getSharedPreferences(STATE, Context.MODE_PRIVATE);
        JSONObject seen = new JSONObject(st.getString("seen", "{}"));      // alert id -> event name
        JSONObject shown = new JSONObject(st.getString("shown", "{}"));    // event name -> notification id
        long now = System.currentTimeMillis();
        Set<String> activeEvents = new HashSet<>();
        ensureChannels(ctx);

        for (int i = 0; i < feats.length(); i++) {
            JSONObject p = feats.getJSONObject(i).optJSONObject("properties");
            if (p == null) continue;
            String id = p.optString("id", p.optString("@id", ""));
            String event = p.optString("event", "Weather alert");
            if ("Cancel".equalsIgnoreCase(p.optString("messageType"))) continue;
            activeEvents.add(event);
            if (id.isEmpty() || seen.has(id)) continue;
            // An update to an alert already seen, for the same kind of alert, is usually just a new end time or wording.
            boolean sameAsBefore = false;
            JSONArray refs = p.optJSONArray("references");
            if (refs != null) for (int r = 0; r < refs.length(); r++) {
                JSONObject ref = refs.optJSONObject(r);
                String rid = ref == null ? "" : ref.optString("identifier", ref.optString("@id", ""));
                for (Iterator<String> it = seen.keys(); it.hasNext(); ) {
                    String k = it.next();
                    if (!rid.isEmpty() && k.endsWith(rid) && event.equals(seen.optString(k))) sameAsBefore = true;
                }
            }
            seen.put(id, event);
            if (sameAsBefore || level(event) < min) continue;
            notifyAlert(ctx, p, event, shown);
        }

        // Clear notifications for alerts that have ended or been cancelled.
        NotificationManagerCompat nm = NotificationManagerCompat.from(ctx);
        for (Iterator<String> it = shown.keys(); it.hasNext(); ) {
            String ev = it.next();
            if (!activeEvents.contains(ev)) { nm.cancel(shown.optInt(ev)); it.remove(); }
        }
        // Forget alerts that are no longer active so the list doesn't grow forever.
        Set<String> activeIds = new HashSet<>();
        for (int i = 0; i < feats.length(); i++) {
            JSONObject p = feats.getJSONObject(i).optJSONObject("properties");
            if (p != null) activeIds.add(p.optString("id", p.optString("@id", "")));
        }
        JSONObject keep = new JSONObject();
        for (Iterator<String> it = seen.keys(); it.hasNext(); ) {
            String k = it.next();
            if (activeIds.contains(k)) keep.put(k, seen.get(k));
        }
        st.edit().putString("seen", keep.toString()).putString("shown", shown.toString()).putLong("checked", now).apply();
    }

    private static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        NotificationChannel w = new NotificationChannel(CH_WARN, "Warnings", NotificationManager.IMPORTANCE_HIGH);
        w.setDescription("National Weather Service warnings for where you are: it's happening or about to");
        NotificationChannel o = new NotificationChannel(CH_OTHER, "Watches and advisories", NotificationManager.IMPORTANCE_DEFAULT);
        o.setDescription("National Weather Service watches (be ready) and advisories (be careful) for where you are");
        nm.createNotificationChannel(w);
        nm.createNotificationChannel(o);
    }

    private static String until(String iso) {
        if (iso == null || iso.isEmpty() || "null".equals(iso)) return null;
        try {
            Date d = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", Locale.US).parse(iso);
            if (d == null) return null;
            Calendar a = Calendar.getInstance(), b = Calendar.getInstance();
            b.setTime(d);
            boolean today = a.get(Calendar.YEAR) == b.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR);
            return new SimpleDateFormat(today ? "h:mm a" : "EEE h:mm a", Locale.getDefault()).format(d);
        } catch (Exception e) { return null; }
    }

    private static String clip(String s, int n) {
        if (s == null) return "";
        s = s.replaceAll("\\s*\\n\\s*\\n\\s*", "\n\n").replaceAll("(?<!\\n)\\n(?!\\n)", " ").trim();
        return s.length() <= n ? s : s.substring(0, n).replaceAll("\\s+\\S*$", "") + "…";
    }

    private static void notifyAlert(Context ctx, JSONObject p, String event, JSONObject shown) throws Exception {
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        String ends = p.isNull("ends") ? p.optString("expires", "") : p.optString("ends", "");
        String u = until(ends);
        String title = event + (u != null ? " until " + u : "");
        String mean = meaning(event);
        StringBuilder big = new StringBuilder(mean);
        String headline = p.isNull("headline") ? "" : p.optString("headline", "");
        String what = p.isNull("description") ? "" : p.optString("description", "");
        String todo = p.isNull("instruction") ? "" : p.optString("instruction", "");
        if (!what.isEmpty()) big.append("\n\n").append(clip(what, 700));
        else if (!headline.isEmpty()) big.append("\n\n").append(headline);
        if (!todo.isEmpty()) big.append("\n\nWhat to do: ").append(clip(todo, 400));

        Intent open = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 7, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean warn = level(event) >= 3;
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, warn ? CH_WARN : CH_OTHER)
            .setSmallIcon(R.drawable.ic_stat_alert)
            .setContentTitle(title)
            .setContentText(mean)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(big.toString()))
            .setSubText("National Weather Service")
            .setPriority(warn ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_DEFAULT)
            .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION)
            .setContentIntent(pi)
            .setAutoCancel(true);
        // One notification per kind of alert: a reissued Flood Watch replaces the old one, a Flood Warning gets its own.
        int nid = 4000 + (event.hashCode() & 0xfff);
        try {
            NotificationManagerCompat.from(ctx).notify(nid, b.build());
            shown.put(event, nid);
        } catch (SecurityException ignored) { }
    }
}
