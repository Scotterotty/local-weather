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
 *
 * Also notifies right after an earthquake you'd likely feel, from the USGS catalog (see checkQuakes). That isn't early
 * warning: ShakeAlert reaches phones only through Android's own Earthquake Alerts. Setting "lw.quakeNotify":
 * "felt" (default), "strong" (magnitude 5+) or "off".
 */
public class AlertWorker extends Worker {
    private static final String PERIODIC = "lw-alerts-periodic";
    private static final String NOW = "lw-alerts-now";
    private static final String APP_PREFS = "CapacitorStorage";
    private static final String STATE = "lw-alerts";
    static final String CH_WARN = "alerts_warnings";
    static final String CH_OTHER = "alerts_watches";
    static final String CH_QUAKE = "earthquakes";
    private static final String ASKED = "askedPermission";

    public AlertWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    static String setting(Context ctx) {
        String v = ctx.getSharedPreferences(APP_PREFS, Context.MODE_PRIVATE).getString("lw.alertNotify", "watches");
        return v == null ? "watches" : v;
    }

    static String quakeSetting(Context ctx) {
        String v = ctx.getSharedPreferences(APP_PREFS, Context.MODE_PRIVATE).getString("lw.quakeNotify", "felt");
        return v == null ? "felt" : v;
    }

    private static boolean isWeatherApp(Context ctx) {
        return "com.scotterotty.localweather".equals(ctx.getPackageName());
    }

    static boolean alertsOn(Context ctx) { return isWeatherApp(ctx) && !"off".equals(setting(ctx)); }

    static boolean quakesOn(Context ctx) { return isWeatherApp(ctx) && !"off".equals(quakeSetting(ctx)); }

    /** True when either weather alerts or earthquake notifications are on; the background check runs for both. */
    static boolean enabled(Context ctx) {
        return alertsOn(ctx) || quakesOn(ctx);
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
        // The two checks are independent: one failing (NWS is US-only) mustn't stop the other.
        boolean failed = false;
        try { check(getApplicationContext()); } catch (Exception e) { failed = true; }
        try { checkQuakes(getApplicationContext()); } catch (Exception e) { failed = true; }
        if (!failed) return Result.success();
        return getRunAttemptCount() >= 2 ? Result.success() : Result.retry();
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
        if (!alertsOn(ctx)) return;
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
        NotificationChannel q = new NotificationChannel(CH_QUAKE, "Earthquakes", NotificationManager.IMPORTANCE_HIGH);
        q.setDescription("Right after an earthquake you'd likely feel where you are, from the USGS. Not early warning: that comes from Android's own Earthquake Alerts");
        nm.createNotificationChannel(w);
        nm.createNotificationChannel(o);
        nm.createNotificationChannel(q);
    }

    // ---------- earthquakes ----------

    static double distKm(double lat1, double lon1, double lat2, double lon2) {
        double r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 6371 * 2 * Math.asin(Math.sqrt(a));
    }

    static String direction(double lat1, double lon1, double lat2, double lon2) {
        double r = Math.PI / 180;
        double y = Math.sin((lon2 - lon1) * r) * Math.cos(lat2 * r);
        double x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos((lon2 - lon1) * r);
        double deg = (Math.atan2(y, x) / r + 360) % 360;
        return new String[]{"N", "NE", "E", "SE", "S", "SW", "W", "NW"}[(int) Math.round(deg / 45) % 8];
    }

    /** Would people here likely feel it? Same rule as the app's "Felt nearby". "strong" = magnitude 5+ you'd feel. */
    static boolean worthNotifying(String setting, double mag, double km) {
        boolean felt = (mag >= 3.5 && km <= 100) || (mag >= 4.5 && km <= 250) || (mag >= 6 && km <= 500);
        if ("strong".equals(setting)) return mag >= 5 && felt;
        return felt;
    }

    /** The same plain words as the app's magnitude scale. */
    static String quakeMeaning(double mag) {
        if (mag < 4) return "Often felt nearby, like a big truck rumbling past.";
        if (mag < 5) return "Felt by most people around. Rattles windows and dishes, little or no damage.";
        if (mag < 6) return "Strong. Can knock things off shelves and damage weaker buildings.";
        if (mag < 7) return "Very strong. Damage across a city-sized area.";
        return "Major. Serious damage over a wide region.";
    }

    static void checkQuakes(Context ctx) throws Exception {
        if (!quakesOn(ctx)) return;
        double[] loc = WidgetUpdateWorker.location(ctx);
        if (loc == null) return;
        String setting = quakeSetting(ctx);
        long now = System.currentTimeMillis();
        SimpleDateFormat isoFmt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
        isoFmt.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
        String since = isoFmt.format(new Date(now - 3 * 3600_000L));
        JSONArray feats = WidgetUpdateWorker.get(String.format(Locale.US,
            "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=%.3f&longitude=%.3f&maxradiuskm=500&minmagnitude=3.5&orderby=time&starttime=%s",
            loc[0], loc[1], since)).getJSONArray("features");

        SharedPreferences st = ctx.getSharedPreferences(STATE, Context.MODE_PRIVATE);
        JSONObject seen = new JSONObject(st.getString("quakesSeen", "{}"));   // event id -> time
        boolean first = !st.contains("quakesSeen");
        ensureChannels(ctx);
        for (int i = 0; i < feats.length(); i++) {
            JSONObject f = feats.getJSONObject(i);
            JSONObject p = f.optJSONObject("properties");
            JSONObject g = f.optJSONObject("geometry");
            JSONArray c = g == null ? null : g.optJSONArray("coordinates");
            String id = f.optString("id", "");
            if (p == null || c == null || c.length() < 2 || id.isEmpty() || seen.has(id)) continue;
            long time = p.optLong("time", 0);
            seen.put(id, time);
            // Only fresh ones: nothing older than 2 hours, and nothing from before the very first check.
            if (first || now - time > 2 * 3600_000L) continue;
            if ("deleted".equals(p.optString("status")) || p.isNull("mag")) continue;
            double mag = p.optDouble("mag", 0), qlon = c.getDouble(0), qlat = c.getDouble(1);
            double km = distKm(loc[0], loc[1], qlat, qlon);
            if (!worthNotifying(setting, mag, km)) continue;
            notifyQuake(ctx, p, id, mag, km, direction(loc[0], loc[1], qlat, qlon), c.length() > 2 ? c.optDouble(2, -1) : -1);
        }
        // Forget anything older than a day.
        JSONObject keep = new JSONObject();
        for (Iterator<String> it = seen.keys(); it.hasNext(); ) {
            String k = it.next();
            if (now - seen.optLong(k, 0) < 86_400_000L) keep.put(k, seen.optLong(k, 0));
        }
        st.edit().putString("quakesSeen", keep.toString()).apply();
    }

    private static void notifyQuake(Context ctx, JSONObject p, String id, double mag, double km, String dir, double depthKm) {
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        boolean metric = WidgetUpdateWorker.celsius(ctx);
        String dist = metric ? Math.max(1, Math.round(km)) + " km" : Math.max(1, Math.round(km / 1.609344)) + " mi";
        String mags = String.format(Locale.US, "%.1f", mag);
        String time = new SimpleDateFormat("h:mm a", Locale.getDefault()).format(new Date(p.optLong("time", 0)));
        String place = p.isNull("place") ? "" : p.optString("place", "");
        String title = "Magnitude " + mags + " earthquake, " + dist + " " + dir + " of you";
        String mean = quakeMeaning(mag);
        StringBuilder big = new StringBuilder();
        big.append(place.isEmpty() ? "" : place + " · ").append(time);
        if (depthKm >= 0) big.append(" · ").append(metric ? Math.round(depthKm) + " km" : Math.round(depthKm / 1.609344) + " mi").append(" deep");
        big.append("\n\n").append(mean);
        if (mag >= 4) big.append("\n\nSmaller aftershocks often follow. If shaking starts: drop, cover and hold on.");
        if (p.optInt("tsunami", 0) == 1) big.append("\n\nIt was in or near the ocean: check tsunami.gov for any tsunami message.");

        String url = p.isNull("url") ? "" : p.optString("url", "");
        Intent open = url.isEmpty()
            ? new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            : new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int nid = 5000 + (id.hashCode() & 0xfff);
        PendingIntent pi = PendingIntent.getActivity(ctx, nid, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Intent app = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent appPi = PendingIntent.getActivity(ctx, 8, app, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CH_QUAKE)
            .setSmallIcon(R.drawable.ic_stat_alert)
            .setContentTitle(title)
            .setContentText(mean)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(big.toString()))
            .setSubText("USGS")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION)
            .setContentIntent(appPi)
            .setAutoCancel(true);
        if (!url.isEmpty()) b.addAction(0, "USGS details", pi);
        try {
            NotificationManagerCompat.from(ctx).notify(nid, b.build());
        } catch (SecurityException ignored) { }
    }

    private static Date parse(String iso) {
        if (iso == null || iso.isEmpty() || "null".equals(iso)) return null;
        try { return new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", Locale.US).parse(iso); } catch (Exception e) { return null; }
    }

    private static boolean sameDay(Date x, Date y) {
        Calendar a = Calendar.getInstance(), b = Calendar.getInstance();
        a.setTime(x);
        b.setTime(y);
        return a.get(Calendar.YEAR) == b.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR);
    }

    // "10 PM" or "10:30 PM", with the weekday in front ("Tue 10 PM") unless it's the same day as `ref`.
    private static String at(Date d, Date ref) {
        Calendar c = Calendar.getInstance();
        c.setTime(d);
        String time = c.get(Calendar.MINUTE) == 0 ? "h a" : "h:mm a";
        return new SimpleDateFormat(sameDay(d, ref) ? time : "EEE " + time, Locale.getDefault()).format(d);
    }

    /**
     * When an alert is in effect, in words that can't be misread: "until 10 PM" (today), "until Tue 10 PM",
     * or, for one that hasn't started yet, "Tue 4 AM to 10 PM" / "Tue 4 AM to Wed 10 AM". Empty if unknown.
     * Used by the notification and the widget's alert line.
     */
    static String when(JSONObject p) {
        Date now = new Date();
        Date start = parse(p.isNull("onset") ? p.optString("effective", "") : p.optString("onset", ""));
        Date end = parse(p.isNull("ends") ? p.optString("expires", "") : p.optString("ends", ""));
        if (start != null && start.getTime() > now.getTime() + 5 * 60 * 1000L) {
            return at(start, now) + (end != null ? " to " + at(end, start) : "");
        }
        return end != null ? "until " + at(end, now) : "";
    }

    private static String clip(String s, int n) {
        if (s == null) return "";
        s = s.replaceAll("\\s*\\n\\s*\\n\\s*", "\n\n").replaceAll("(?<!\\n)\\n(?!\\n)", " ").trim();
        return s.length() <= n ? s : s.substring(0, n).replaceAll("\\s+\\S*$", "") + "…";
    }

    private static void notifyAlert(Context ctx, JSONObject p, String event, JSONObject shown) throws Exception {
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        String w = when(p);
        String title = event + (w.isEmpty() ? "" : " " + w);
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
