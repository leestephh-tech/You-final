package com.aistudio.you.rlmvzq;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class YouMoodReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        YouMoodHelper.updateAllWidgetsAndIcon(context);
        YouMoodHelper.scheduleNextMoodAlarm(context);
    }
}
