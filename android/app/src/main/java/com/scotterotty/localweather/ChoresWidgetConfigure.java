package com.scotterotty.localweather;

import android.app.Activity;
import android.app.AlertDialog;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.os.Bundle;

/** Shown when a Chores widget is added (or reconfigured): pick whose chores it shows, or everyone's. */
public class ChoresWidgetConfigure extends Activity {
    private int widgetId = AppWidgetManager.INVALID_APPWIDGET_ID;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setResult(RESULT_CANCELED);
        Bundle extras = getIntent().getExtras();
        if (extras != null) widgetId = extras.getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return; }

        String[] names = ChoresWidget.names(this);
        String[] items = new String[names.length + 1];
        items[0] = "Everyone";
        System.arraycopy(names, 0, items, 1, names.length);
        new AlertDialog.Builder(this)
            .setTitle(names.length == 0 ? "Open Chores once first, then pick a person here" : "Whose chores should this widget show?")
            .setItems(items, (d, which) -> done(which == 0 ? ChoresWidget.EVERYONE : which - 1))
            .setOnCancelListener(d -> done(ChoresWidget.EVERYONE))
            .show();
    }

    private void done(int who) {
        ChoresWidget.setWho(this, widgetId, who);
        ChoresWidget.render(this, AppWidgetManager.getInstance(this), widgetId);
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId));
        finish();
    }
}
