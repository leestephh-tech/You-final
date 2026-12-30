package com.aistudio.you.rlmvzq;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

public class YouWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        YouMoodHelper.updateAllWidgetsAndIcon(context);
        YouMoodHelper.scheduleNextMoodAlarm(context);
    }

    @Override
    public void onEnabled(Context context) {
        YouMoodHelper.updateAllWidgetsAndIcon(context);
        YouMoodHelper.scheduleNextMoodAlarm(context);
    }
}
