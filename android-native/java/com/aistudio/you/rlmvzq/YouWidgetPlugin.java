package com.aistudio.you.rlmvzq;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "YouWidget")
public class YouWidgetPlugin extends Plugin {
    @PluginMethod
    public void syncWidget(PluginCall call) {
        Context context = getContext();
        SharedPreferences.Editor editor = YouMoodHelper.prefs(context).edit();

        String message = call.getString("message");
        String footer = call.getString("footer");
        String shape = call.getString("shape");
        String bgColor = call.getString("bgColor");
        String inkColor = call.getString("inkColor");
        Integer alpha = call.getInt("alphaPercent");
        Integer radius = call.getInt("cornerRadiusDp");
        Integer fontSp = call.getInt("fontSizeSp");

        if (message != null && !message.isEmpty()) editor.putString(YouMoodHelper.KEY_MESSAGE, message);
        if (footer != null && !footer.isEmpty()) editor.putString(YouMoodHelper.KEY_FOOTER, footer);
        if (shape != null && !shape.isEmpty()) editor.putString(YouMoodHelper.KEY_SHAPE, shape);
        if (bgColor != null && !bgColor.isEmpty()) editor.putString(YouMoodHelper.KEY_BG_COLOR, bgColor);
        if (inkColor != null && !inkColor.isEmpty()) editor.putString(YouMoodHelper.KEY_INK_COLOR, inkColor);
        if (alpha != null) editor.putInt(YouMoodHelper.KEY_ALPHA, alpha);
        if (radius != null) editor.putInt(YouMoodHelper.KEY_RADIUS, radius);
        if (fontSp != null) editor.putInt(YouMoodHelper.KEY_FONT_SP, fontSp);

        editor.putString(YouMoodHelper.KEY_LAST_OPENED, YouMoodHelper.todayKey());
        editor.apply();

        YouMoodHelper.updateAllWidgetsAndIcon(context);
        YouMoodHelper.scheduleNextMoodAlarm(context);

        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void pinWidget(PluginCall call) {
        Context context = getContext();
        JSObject ret = new JSObject();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            if (manager.isRequestPinAppWidgetSupported()) {
                ComponentName provider = new ComponentName(context, YouWidgetProvider.class);
                boolean requested = manager.requestPinAppWidget(provider, null, null);
                ret.put("supported", requested);
                call.resolve(ret);
                return;
            }
        }
        ret.put("supported", false);
        call.resolve(ret);
    }

    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        String url = call.getString("url");
        JSObject ret = new JSObject();
        if (url == null || !url.startsWith("https://")) {
            ret.put("opened", false);
            call.resolve(ret);
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            ret.put("opened", true);
        } catch (Exception e) {
            ret.put("opened", false);
        }
        call.resolve(ret);
    }
}
