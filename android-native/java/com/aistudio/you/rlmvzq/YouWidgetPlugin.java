package com.aistudio.you.rlmvzq;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.view.Window;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "YouWidget")
public class YouWidgetPlugin extends Plugin {
    private static final String CHANNEL_ID = "you_daily_words";
    private static final int WORD_NOTIF_ID = 7301;

    @PluginMethod
    public void syncWidget(PluginCall call) {
        Context context = getContext();
        SharedPreferences.Editor editor = YouMoodHelper.prefs(context).edit();

        String message = call.getString("message");
        String footer = call.getString("footer");
        String shape = call.getString("shape");
        String bgColor = call.getString("bgColor");
        String inkColor = call.getString("inkColor");
        String openMode = call.getString("openMode");
        String moodOverride = call.getString("moodOverride");
        Integer alpha = call.getInt("alphaPercent");
        Integer radius = call.getInt("cornerRadiusDp");
        Integer fontSp = call.getInt("fontSizeSp");

        if (message != null && !message.isEmpty()) editor.putString(YouMoodHelper.KEY_MESSAGE, message);
        if (footer != null && !footer.isEmpty()) editor.putString(YouMoodHelper.KEY_FOOTER, footer);
        if (shape != null && !shape.isEmpty()) editor.putString(YouMoodHelper.KEY_SHAPE, shape);
        if (bgColor != null && !bgColor.isEmpty()) editor.putString(YouMoodHelper.KEY_BG_COLOR, bgColor);
        if (inkColor != null && !inkColor.isEmpty()) editor.putString(YouMoodHelper.KEY_INK_COLOR, inkColor);
        if ("FILLED".equals(openMode) || "BG_TRANSPARENT".equals(openMode) || "ALL_TRANSPARENT".equals(openMode)) {
            editor.putString(YouMoodHelper.KEY_OPEN_MODE, openMode);
        }
        if ("AUTO".equals(moodOverride)
                || "SMILE".equals(moodOverride)
                || "ANNOYED".equals(moodOverride)
                || "ANGRY".equals(moodOverride)
                || "SAD_RED_ALERT".equals(moodOverride)
                || "SLEEP".equals(moodOverride)) {
            editor.putString(YouMoodHelper.KEY_MOOD_OVERRIDE, moodOverride);
        }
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
    public void setStatusBarStyle(PluginCall call) {
        final String bgColor = call.getString("bgColor", "#F6EFE9");
        final Boolean isDark = call.getBoolean("isDark", false);
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> {
                try {
                    Window window = getActivity().getWindow();
                    if (window == null) return;
                    WindowCompat.setDecorFitsSystemWindows(window, true);
                    int color = Color.parseColor(bgColor);
                    window.setStatusBarColor(color);
                    window.setNavigationBarColor(color);
                    WindowInsetsControllerCompat controller =
                        WindowCompat.getInsetsController(window, window.getDecorView());
                    if (controller != null) {
                        boolean lightBars = !Boolean.TRUE.equals(isDark);
                        controller.setAppearanceLightStatusBars(lightBars);
                        controller.setAppearanceLightNavigationBars(lightBars);
                    }
                } catch (Exception ignored) {
                    // Ignore invalid color values
                }
            });
        }
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void showWordNotification(PluginCall call) {
        Context context = getContext();
        String title = call.getString("title", "You");
        String body = call.getString("body", "Un petit mot t'attend…");
        JSObject ret = new JSObject();

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
                    ret.put("shown", false);
                    call.resolve(ret);
                    return;
                }
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
                    NotificationChannel channel = new NotificationChannel(
                        CHANNEL_ID,
                        "You",
                        NotificationManager.IMPORTANCE_HIGH
                    );
                    channel.setDescription("Rappels discrets");
                    nm.createNotificationChannel(channel);
                }
            }

            Intent intent = new Intent(context, MainActivity.class);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pendingOpen = PendingIntent.getActivity(context, 73, intent, flags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(context.getApplicationInfo().icon)
                .setContentTitle(title)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingOpen);

            NotificationManagerCompat.from(context).notify(WORD_NOTIF_ID, builder.build());
            ret.put("shown", true);
        } catch (Exception e) {
            ret.put("shown", false);
        }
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
