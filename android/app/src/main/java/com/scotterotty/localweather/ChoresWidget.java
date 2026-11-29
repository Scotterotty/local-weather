package com.scotterotty.localweather;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.text.style.RelativeSizeSpan;
import android.text.style.StrikethroughSpan;
import android.text.style.StyleSpan;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Chores home-screen widget (Chores app only; Sunnyloha's manifest doesn't register it).
 * The web app saves the next two weeks of chores as JSON in Capacitor Preferences ("lw.choresWidget"), so this only
 * picks today's day and draws it. Each widget shows one person, or everyone (-1), picked in ChoresWidgetConfigure.
 */
public class ChoresWidget extends AppWidgetProvider {
    static final String PREFS = "CapacitorStorage";
    static final String DATA_KEY = "lw.choresWidget";
    static final String WHO_PREFS = "ChoresWidget";
    static final int EVERYONE = -1;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) render(context, manager, id);
    }

    @Override
    public void onDeleted(Context context, int[] ids) {
        SharedPreferences.Editor e = context.getSharedPreferences(WHO_PREFS, Context.MODE_PRIVATE).edit();
        for (int id : ids) e.remove("who_" + id);
        e.apply();
    }

    /** Redraw every Chores widget, e.g. after the app saved new checkmarks. Does nothing in Sunnyloha. */
    static void refreshAll(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        int[] ids = m.getAppWidgetIds(new ComponentName(context, ChoresWidget.class));
        for (int id : ids) render(context, m, id);
    }

    static int whoFor(Context context, int id) {
        return context.getSharedPreferences(WHO_PREFS, Context.MODE_PRIVATE).getInt("who_" + id, EVERYONE);
    }

    static void setWho(Context context, int id, int who) {
        context.getSharedPreferences(WHO_PREFS, Context.MODE_PRIVATE).edit().putInt("who_" + id, who).apply();
    }

    /** Names saved by the app, for the configure screen. Empty until the app has been opened once. */
    static String[] names(Context context) {
        try {
            JSONArray kids = new JSONObject(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(DATA_KEY, "{}")).optJSONArray("kids");
            if (kids == null) return new String[0];
            String[] out = new String[kids.length()];
            for (int i = 0; i < out.length; i++) out[i] = kids.getJSONObject(i).optString("n", "Person " + (i + 1));
            return out;
        } catch (Exception e) {
            return new String[0];
        }
    }

    static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_chores);
        Intent open = new Intent(context, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        v.setOnClickPendingIntent(R.id.c_root, PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

        Date now = new Date();
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now);
        String dayLabel = new SimpleDateFormat("EEE, MMM d", Locale.getDefault()).format(now);
        int who = whoFor(context, id);
        String title = "Chores";
        CharSequence body;
        String count = "";
        try {
            JSONObject data = new JSONObject(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(DATA_KEY, "{}"));
            JSONArray kids = data.optJSONArray("kids");
            JSONObject days = data.optJSONObject("days");
            JSONArray day = days == null ? null : days.optJSONArray(today);
            if (kids == null || day == null) {
                body = "Open Chores to update this widget.";
            } else if (who != EVERYONE && who < kids.length()) {
                JSONObject kid = kids.getJSONObject(who);
                title = kid.optString("n");
                JSONArray tasks = day.optJSONArray(who);
                int done = 0, total = tasks == null ? 0 : tasks.length();
                SpannableStringBuilder sb = new SpannableStringBuilder();
                for (int i = 0; i < total; i++) {
                    JSONObject t = tasks.getJSONObject(i);
                    if (t.optBoolean("done")) done++;
                    if (sb.length() > 0) sb.append("\n");
                    addTask(sb, t);
                }
                if (total == 0) sb.append("Nothing today");
                count = total == 0 ? "" : (done == total ? "All done" : done + " of " + total);
                body = sb;
            } else {
                SpannableStringBuilder sb = new SpannableStringBuilder();
                // People in the order the board lists them (the page sends "order"; older data has none).
                JSONArray order = data.optJSONArray("order");
                boolean useOrder = order != null && order.length() == kids.length();
                for (int pos = 0; pos < kids.length(); pos++) {
                    int k = useOrder ? order.optInt(pos, pos) : pos;
                    if (k < 0 || k >= kids.length() || k >= day.length()) continue;
                    JSONObject kid = kids.getJSONObject(k);
                    JSONArray tasks = day.optJSONArray(k);
                    int done = 0, total = tasks == null ? 0 : tasks.length();
                    StringBuilder left = new StringBuilder();
                    for (int i = 0; i < total; i++) {
                        JSONObject t = tasks.getJSONObject(i);
                        if (t.optBoolean("done")) done++;
                        else { if (left.length() > 0) left.append(", "); left.append(t.optString("t")); }
                    }
                    if (sb.length() > 0) sb.append("\n");
                    int s = sb.length();
                    sb.append(kid.optString("n"));
                    sb.setSpan(new StyleSpan(Typeface.BOLD), s, sb.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                    sb.setSpan(new ForegroundColorSpan(lighten(kid.optString("c", "#ffffff"))), s, sb.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                    String status = total == 0 ? "  nothing today" : done == total ? "  all done ✓" : "  " + done + "/" + total + " · " + left;
                    int s2 = sb.length();
                    sb.append(status);
                    if (total == 0 || done == total) sb.setSpan(new ForegroundColorSpan(0xD9FFFFFF), s2, sb.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                }
                body = sb;
            }
        } catch (Exception e) {
            body = "Open Chores to update this widget.";
        }
        v.setTextViewText(R.id.c_title, title);
        v.setTextViewText(R.id.c_day, dayLabel);
        v.setTextViewText(R.id.c_count, count);
        v.setTextViewText(R.id.c_body, body);
        manager.updateAppWidget(id, v);
    }

    private static void addTask(SpannableStringBuilder sb, JSONObject t) {
        boolean done = t.optBoolean("done");
        int s = sb.length();
        sb.append(done ? "✓ " : "○ ").append(t.optString("t"));
        if (done) {
            sb.setSpan(new StrikethroughSpan(), s + 2, sb.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            sb.setSpan(new ForegroundColorSpan(0xB3FFFFFF), s, sb.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        String tag = t.optString("tag");
        if (!tag.isEmpty() && !"Daily".equals(tag)) {
            int s2 = sb.length();
            sb.append("  ").append(tag.toLowerCase(Locale.getDefault()));
            sb.setSpan(new RelativeSizeSpan(0.8f), s2, sb.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            sb.setSpan(new ForegroundColorSpan(0xB3FFFFFF), s2, sb.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
    }

    /** Kid colors are picked for a light page; mix them toward white so they read on the dark widget. */
    private static int lighten(String hex) {
        try {
            int c = Color.parseColor(hex);
            return Color.rgb((Color.red(c) + 2 * 255) / 3, (Color.green(c) + 2 * 255) / 3, (Color.blue(c) + 2 * 255) / 3);
        } catch (Exception e) {
            return Color.WHITE;
        }
    }
}
