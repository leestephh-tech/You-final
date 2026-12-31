package com.aistudio.you.rlmvzq;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Build;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

public final class YouMoodHelper {
    public static final String PREFS_NAME = "you_widget_prefs";
    public static final String KEY_LAST_OPENED = "last_opened_date_key";
    public static final String KEY_MESSAGE = "widget_message";
    public static final String KEY_FOOTER = "widget_footer";
    public static final String KEY_ALPHA = "widget_alpha";
    public static final String KEY_RADIUS = "widget_radius";
    public static final String KEY_FONT_SP = "widget_font_sp";
    public static final String KEY_SHAPE = "widget_shape";
    public static final String KEY_BG_COLOR = "widget_bg_color";
    public static final String KEY_INK_COLOR = "widget_ink_color";
    public static final String KEY_OPEN_MODE = "widget_open_mode";
    public static final String KEY_MOOD_OVERRIDE = "remote_mood_override";

    public static final String ACTION_UPDATE_MOOD = "com.aistudio.you.rlmvzq.ACTION_UPDATE_MOOD";

    private static final String[] ICON_ALIASES = new String[] {
        ".MainActivityAliasSmile",
        ".MainActivityAliasAnnoyed",
        ".MainActivityAliasAngry",
        ".MainActivityAliasSad"
    };

    private static final String SLEEP_MESSAGE = "C'est l'heure du sommeil mon amour";

    private YouMoodHelper() {}

    public static String todayKey() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    public static String yesterdayKey() {
        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.DAY_OF_YEAR, -1);
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(cal.getTime());
    }

    public static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static String resolveMood(Context context) {
        SharedPreferences p = prefs(context);
        String override = p.getString(KEY_MOOD_OVERRIDE, "AUTO");
        if ("SMILE".equals(override)
                || "ANNOYED".equals(override)
                || "ANGRY".equals(override)
                || "SAD_RED_ALERT".equals(override)
                || "SLEEP".equals(override)) {
            return override;
        }

        Calendar cal = Calendar.getInstance();
        int h = cal.get(Calendar.HOUR_OF_DAY);
        String lastOpened = p.getString(KEY_LAST_OPENED, "");
        String today = todayKey();
        String yesterday = yesterdayKey();
        boolean openedToday = today.equals(lastOpened);
        boolean openedYesterday = yesterday.equals(lastOpened);

        boolean isSleepWindow = h >= 23 || h < 5;
        if (openedToday && isSleepWindow) return "SLEEP";
        if (openedYesterday && h < 5) return "SLEEP";
        if (openedToday) return "OPENED";
        if (h >= 5 && h <= 9) return "SMILE";
        if (h >= 10 && h <= 13) return "ANNOYED";
        if (h >= 14 && h <= 17) return "ANGRY";
        return "SAD_RED_ALERT";
    }

    public static void markOpenedToday(Context context) {
        prefs(context).edit().putString(KEY_LAST_OPENED, todayKey()).apply();
    }

    public static void syncLauncherIcon(Context context, String mood) {
        String targetAlias;
        if ("ANNOYED".equals(mood)) {
            targetAlias = ".MainActivityAliasAnnoyed";
        } else if ("ANGRY".equals(mood)) {
            targetAlias = ".MainActivityAliasAngry";
        } else if ("SAD_RED_ALERT".equals(mood)) {
            targetAlias = ".MainActivityAliasSad";
        } else {
            targetAlias = ".MainActivityAliasSmile";
        }

        PackageManager pm = context.getPackageManager();
        String pkg = context.getPackageName();
        for (String alias : ICON_ALIASES) {
            ComponentName component = new ComponentName(pkg, pkg + alias);
            int desired = alias.equals(targetAlias)
                ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            int current = pm.getComponentEnabledSetting(component);
            if (current != desired) {
                pm.setComponentEnabledSetting(component, desired, PackageManager.DONT_KILL_APP);
            }
        }
    }

    private static Bitmap createRoundedBitmap(int color, float radiusPx) {
        int width = 400;
        int height = 200;
        Bitmap bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(color);
        canvas.drawRoundRect(new RectF(0, 0, width, height), radiusPx, radiusPx, paint);
        return bmp;
    }

    private static int applyAlpha(int rgbColor, int alphaPercent) {
        int clamped = Math.max(75, Math.min(100, alphaPercent));
        int alpha = Math.round((clamped / 100f) * 255f);
        return Color.argb(alpha, Color.red(rgbColor), Color.green(rgbColor), Color.blue(rgbColor));
    }

    private static int parseColorSafe(String hex, int fallback) {
        if (hex == null || hex.isEmpty()) return fallback;
        try {
            return Color.parseColor(hex);
        } catch (IllegalArgumentException e) {
            return fallback;
        }
    }

    public static void updateAllWidgetsAndIcon(Context context) {
        String mood = resolveMood(context);
        syncLauncherIcon(context, mood);

        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName provider = new ComponentName(context, YouWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(provider);
        if (ids == null || ids.length == 0) return;

        SharedPreferences p = prefs(context);
        int alphaPercent = p.getInt(KEY_ALPHA, 96);
        int cornerDp = p.getInt(KEY_RADIUS, 24);
        int fontSp = p.getInt(KEY_FONT_SP, 16);
        String shape = p.getString(KEY_SHAPE, "ROUNDED");
        String savedMessage = p.getString(KEY_MESSAGE, "Ouvre-moi ❤️");
        String footer = p.getString(KEY_FOOTER, "Chapitre 1 • Page 1");

        String openMode = p.getString(KEY_OPEN_MODE, "ALL_TRANSPARENT");
        boolean isOpenedState = "OPENED".equals(mood) || "SLEEP".equals(mood);
        boolean transparentBg = isOpenedState && !"FILLED".equals(openMode);
        boolean hideContent = isOpenedState && "ALL_TRANSPARENT".equals(openMode);

        int baseBg;
        int ink;
        int heartRes;
        String displayText;
        boolean redAlert = false;

        if ("SLEEP".equals(mood)) {
            if (transparentBg) {
                baseBg = Color.TRANSPARENT;
                ink = Color.WHITE;
            } else {
                baseBg = Color.parseColor("#232533");
                ink = Color.parseColor("#F4EAD3");
            }
            heartRes = R.drawable.ic_heart_sleep;
            displayText = SLEEP_MESSAGE;
        } else if ("OPENED".equals(mood)) {
            if (transparentBg) {
                baseBg = Color.TRANSPARENT;
                ink = Color.WHITE;
            } else {
                baseBg = parseColorSafe(p.getString(KEY_BG_COLOR, "#F6EFE9"), Color.parseColor("#F6EFE9"));
                ink = parseColorSafe(p.getString(KEY_INK_COLOR, "#2C211E"), Color.parseColor("#2C211E"));
            }
            heartRes = R.drawable.ic_heart_smile;
            displayText = savedMessage;
        } else if ("SAD_RED_ALERT".equals(mood)) {
            baseBg = Color.parseColor("#FBE8EC");
            ink = Color.parseColor("#471722");
            heartRes = R.drawable.ic_heart_sad;
            displayText = "Tu m'as oublié aujourd'hui…";
            redAlert = true;
        } else if ("ANGRY".equals(mood)) {
            baseBg = parseColorSafe(p.getString(KEY_BG_COLOR, "#F6EFE9"), Color.parseColor("#F6EFE9"));
            ink = parseColorSafe(p.getString(KEY_INK_COLOR, "#2C211E"), Color.parseColor("#2C211E"));
            heartRes = R.drawable.ic_heart_angry;
            displayText = "Je t'attends toujours !";
        } else if ("ANNOYED".equals(mood)) {
            baseBg = parseColorSafe(p.getString(KEY_BG_COLOR, "#F6EFE9"), Color.parseColor("#F6EFE9"));
            ink = parseColorSafe(p.getString(KEY_INK_COLOR, "#2C211E"), Color.parseColor("#2C211E"));
            heartRes = R.drawable.ic_heart_annoyed;
            displayText = "Tu ne m'as pas encore ouvert…";
        } else {
            baseBg = parseColorSafe(p.getString(KEY_BG_COLOR, "#F6EFE9"), Color.parseColor("#F6EFE9"));
            ink = parseColorSafe(p.getString(KEY_INK_COLOR, "#2C211E"), Color.parseColor("#2C211E"));
            heartRes = R.drawable.ic_heart_smile;
            displayText = "Ouvre-moi ❤️";
        }

        float density = context.getResources().getDisplayMetrics().density;
        float radiusPx;
        int padHDp;
        int padVDp;
        if ("PILL".equals(shape)) {
            radiusPx = 100f;
            padHDp = 36;
            padVDp = 18;
        } else if ("SOFT_SQUARE".equals(shape)) {
            radiusPx = 22f;
            padHDp = 18;
            padVDp = 14;
        } else {
            radiusPx = Math.max(16f, Math.min(92f, cornerDp * 2f));
            padHDp = 18 + Math.round(Math.max(0, cornerDp - 16) * 0.45f);
            padVDp = 16;
        }
        int padHPx = Math.round(padHDp * density);
        int padVPx = Math.round(padVDp * density);

        int mutedInk = transparentBg
            ? Color.argb(215, 255, 255, 255)
            : Color.argb(175, Color.red(ink), Color.green(ink), Color.blue(ink));
        Bitmap bgBitmap = transparentBg ? null : createRoundedBitmap(applyAlpha(baseBg, alphaPercent), radiusPx);
        Bitmap redOff = redAlert ? createRoundedBitmap(Color.TRANSPARENT, radiusPx) : null;
        Bitmap redOn = redAlert ? createRoundedBitmap(Color.argb(92, 220, 38, 38), radiusPx) : null;

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingOpen = PendingIntent.getActivity(context, 0, openIntent, flags);

        int layoutId = transparentBg
            ? R.layout.widget_you_layout_transparent
            : R.layout.widget_you_layout;

        for (int widgetId : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);
            if (hideContent) {
                views.setViewVisibility(R.id.widget_content, View.INVISIBLE);
                views.setTextColor(R.id.widget_header_text, Color.TRANSPARENT);
                views.setTextColor(R.id.widget_message_text, Color.TRANSPARENT);
                views.setTextColor(R.id.widget_footer_text, Color.TRANSPARENT);
            } else {
                views.setViewVisibility(R.id.widget_content, View.VISIBLE);
                views.setViewPadding(R.id.widget_content, padHPx, padVPx, padHPx, padVPx);
                if (!transparentBg) {
                    views.setImageViewBitmap(R.id.widget_background_image, bgBitmap);
                    if (redAlert) {
                        views.setViewVisibility(R.id.widget_alert_flipper, View.VISIBLE);
                        views.setImageViewBitmap(R.id.widget_red_filter_off, redOff);
                        views.setImageViewBitmap(R.id.widget_red_filter_on, redOn);
                    } else {
                        views.setViewVisibility(R.id.widget_alert_flipper, View.GONE);
                    }
                }
                views.setImageViewResource(R.id.widget_heart_icon, heartRes);
                views.setTextViewText(R.id.widget_message_text, displayText);
                views.setTextViewText(R.id.widget_footer_text, footer);
                views.setTextColor(R.id.widget_header_text, mutedInk);
                views.setTextColor(R.id.widget_message_text, ink);
                views.setTextColor(R.id.widget_footer_text, mutedInk);
                views.setTextViewTextSize(
                    R.id.widget_message_text,
                    TypedValue.COMPLEX_UNIT_SP,
                    Math.max(12, Math.min(22, fontSp))
                );
            }

            views.setOnClickPendingIntent(R.id.widget_root, pendingOpen);
            manager.updateAppWidget(widgetId, views);
        }
    }

    public static void scheduleNextMoodAlarm(Context context) {
        int[] boundaryHours = new int[] { 5, 10, 14, 18, 23 };
        Calendar now = Calendar.getInstance();
        Calendar next = null;

        for (int hour : boundaryHours) {
            Calendar candidate = Calendar.getInstance();
            candidate.set(Calendar.HOUR_OF_DAY, hour);
            candidate.set(Calendar.MINUTE, 0);
            candidate.set(Calendar.SECOND, 5);
            candidate.set(Calendar.MILLISECOND, 0);
            if (candidate.after(now)) {
                next = candidate;
                break;
            }
        }
        if (next == null) {
            next = Calendar.getInstance();
            next.add(Calendar.DAY_OF_YEAR, 1);
            next.set(Calendar.HOUR_OF_DAY, 5);
            next.set(Calendar.MINUTE, 0);
            next.set(Calendar.SECOND, 5);
            next.set(Calendar.MILLISECOND, 0);
        }

        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;

        Intent intent = new Intent(context, YouMoodReceiver.class);
        intent.setAction(ACTION_UPDATE_MOOD);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(context, 42, intent, flags);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
        } else {
            alarmManager.set(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
        }
    }
}
