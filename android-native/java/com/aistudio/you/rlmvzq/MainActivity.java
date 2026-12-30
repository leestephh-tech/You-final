package com.aistudio.you.rlmvzq;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(YouWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onResume() {
        super.onResume();
        YouMoodHelper.markOpenedToday(this);
        YouMoodHelper.updateAllWidgetsAndIcon(this);
        YouMoodHelper.scheduleNextMoodAlarm(this);
    }
}
