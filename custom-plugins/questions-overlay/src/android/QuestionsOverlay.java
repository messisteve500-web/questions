package com.questions.overlay;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.apache.cordova.CordovaPlugin;
import org.apache.cordova.CallbackContext;
import org.json.JSONArray;
import org.json.JSONException;

public class QuestionsOverlay extends CordovaPlugin {

    private WindowManager wm;
    private LinearLayout root, panel;
    private TextView questionView, answersView;
    private WindowManager.LayoutParams params;
    private String question = "Questions AI";
    private String answers = "";
    private boolean expanded = false;
    private boolean waitingForPermission = false;
    private Button bubbleView;
    private int bubbleColor = Color.rgb(30, 136, 229);

    private int colorForRobot(String robot) {
        switch (robot) {
            case "neon": return Color.rgb(0, 220, 180);
            case "violet": return Color.rgb(145, 70, 230);
            case "blue-neon": return Color.rgb(0, 180, 255);
            case "violet-neon": return Color.rgb(190, 0, 255);
            case "red": return Color.rgb(220, 45, 65);
            case "black": return Color.rgb(25, 25, 30);
            case "blue":
            default: return Color.rgb(30, 136, 229);
        }
    }

    private int dp(float value) {
        return (int)(value * cordova.getActivity()
            .getResources().getDisplayMetrics().density);
    }

    private GradientDrawable background(int color, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radius));
        return d;
    }

    private TextView text(String value, int size, int color) {
        TextView t = new TextView(cordova.getActivity());
        t.setText(value);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setPadding(dp(12), dp(8), dp(12), dp(8));
        return t;
    }

    private boolean permitted() {
        return Build.VERSION.SDK_INT < 23 ||
            Settings.canDrawOverlays(cordova.getActivity());
    }

    private void createOverlay() {
        if (root != null) return;

        Context c = cordova.getActivity();

        String savedRobot = c.getSharedPreferences(
            "QuestionsOverlay", Context.MODE_PRIVATE
        ).getString("robot", "blue");
        bubbleColor = colorForRobot(savedRobot);

        wm = (WindowManager)c.getSystemService(Context.WINDOW_SERVICE);

        root = new LinearLayout(c);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.RIGHT);
        root.setPadding(dp(6), dp(6), dp(6), dp(6));

        panel = new LinearLayout(c);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setBackground(background(Color.rgb(24,26,43), 20));
        panel.setPadding(dp(8), dp(8), dp(8), dp(8));
        panel.setLayoutParams(new LinearLayout.LayoutParams(
            230, 230));

        LinearLayout header = new LinearLayout(c);
        header.setGravity(Gravity.CENTER_VERTICAL);

        TextView title = text("🤖 Questions AI", 17, Color.WHITE);
        title.setTypeface(null, Typeface.BOLD);
        header.addView(title, new LinearLayout.LayoutParams(
            0, -2, 1));

        Button close = new Button(c);
        close.setText("✕");
        close.setOnClickListener(v -> togglePanel());
        header.addView(close);

        panel.addView(header);

        questionView = text(question, 16, Color.WHITE);
        questionView.setTypeface(null, Typeface.BOLD);
        panel.addView(questionView);

        ScrollView scroll = new ScrollView(c);
        answersView = text(answers, 15, Color.LTGRAY);
        scroll.addView(answersView);
        panel.addView(scroll, new LinearLayout.LayoutParams(
            -1, 0, 1f));

        root.addView(panel);
        panel.setVisibility(View.GONE);

        bubbleView = new Button(c);
        bubbleView.setText("🤖");
        bubbleView.setTextSize(23);
        bubbleView.setTextColor(Color.WHITE);
        bubbleView.setBackground(background(bubbleColor, 50));

        root.addView(bubbleView, new LinearLayout.LayoutParams(
            dp(60), dp(60)));

        params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            Build.VERSION.SDK_INT >= 26
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT);

        params.gravity = Gravity.TOP | Gravity.RIGHT;
        params.x = dp(12);
        params.y = dp(180);

        // Déplacement de la bulle avec le doigt
        bubbleView.setOnTouchListener(new View.OnTouchListener() {
            float downX, downY;
            int startX, startY;
            boolean moved;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        downX = e.getRawX();
                        downY = e.getRawY();
                        startX = params.x;
                        startY = params.y;
                        moved = false;
                        return true;

                    case MotionEvent.ACTION_MOVE:
                        int dx = (int)(downX - e.getRawX());
                        int dy = (int)(e.getRawY() - downY);
                        if (Math.abs(dx) > dp(5) ||
                            Math.abs(dy) > dp(5)) moved = true;
                        params.x = Math.max(0, startX + dx);
                        params.y = Math.max(0, startY + dy);
                        try { wm.updateViewLayout(root, params); }
                        catch (Exception ignored) {}
                        return true;

                    case MotionEvent.ACTION_UP:
                        if (!moved) togglePanel();
                        return true;
                }
                return false;
            }
        });
    }

    private void togglePanel() {
        if (panel == null) return;
        expanded = !expanded;
        panel.setVisibility(expanded ? View.VISIBLE : View.GONE);
    }

    private void updateContent(String q, JSONArray a) {
        question = q;
        StringBuilder b = new StringBuilder();

        if (a != null) {
            for (int i = 0; i < a.length(); i++) {
                b.append("• ")
                 .append(a.optString(i))
                 .append("\n\n");
            }
        }

        answers = b.toString();

        if (questionView != null) {
            questionView.setText(question);
            answersView.setText(answers);
        }
    }

    private void updateTextContent(String value) {
        question = "🤖 Réponse Gemini";
        answers = value;

        if (questionView != null) {
            questionView.setText(question);
            answersView.setText(answers);
        }
    }

    private void showOverlay(CallbackContext cb) {
        cordova.getActivity().runOnUiThread(() -> {
            try {
                if (!permitted()) {
                    cb.error("Autorisation de superposition non accordée");
                    return;
                }

                createOverlay();

                if (root.getParent() == null) {
                    wm.addView(root, params);
                }

                cb.success("Bulle Questions affichée");
            } catch (Exception e) {
                cb.error(e.getMessage());
            }
        });
    }

    private void hideOverlay(CallbackContext cb) {
        cordova.getActivity().runOnUiThread(() -> {
            try {
                if (root != null && root.getParent() != null) {
                    wm.removeView(root);
                }
                root = null;
                bubbleView = null;
                panel = null;
                questionView = null;
                answersView = null;
                cb.success("Bulle masquée");
            } catch (Exception e) {
                cb.error(e.getMessage());
            }
        });
    }

    @Override
    public boolean execute(String action, JSONArray args,
                           CallbackContext cb) throws JSONException {

        if ("requestPermission".equals(action)) {
            if (permitted()) {
                cb.success("Autorisation déjà accordée");
            } else {
                waitingForPermission = true;

                Intent intent = new Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" +
                        cordova.getActivity().getPackageName()));

                cordova.getActivity().startActivity(intent);
                cb.success("Autorisation demandée");
            }
            return true;
        }

        if ("checkPermission".equals(action)) {
            cb.success(permitted() ? "granted" : "denied");
            return true;
        }

        if ("show".equals(action)) {
            showOverlay(cb);
            return true;
        }

        if ("hide".equals(action)) {
            hideOverlay(cb);
            return true;
        }

        if ("updateText".equals(action)) {
            String value = args.optString(0, "");

            cordova.getActivity().runOnUiThread(() -> {
                try {
                    if (!permitted()) {
                        cb.error("Autorisation de superposition non accordée");
                        return;
                    }

                    createOverlay();

                    if (root.getParent() == null) {
                        wm.addView(root, params);
                    }

                    updateTextContent(value);
                    expanded = true;
                    panel.setVisibility(View.VISIBLE);

                    cb.success("Réponse Gemini affichée");
                } catch (Exception e) {
                    cb.error(e.getMessage());
                }
            });
            return true;
        }

        if ("setRobot".equals(action)) {
            String robot = args.optString(0, "blue");

            cordova.getActivity().runOnUiThread(() -> {
                bubbleColor = colorForRobot(robot);

                cordova.getActivity().getSharedPreferences(
                    "QuestionsOverlay", Context.MODE_PRIVATE
                ).edit().putString("robot", robot).apply();

                if (bubbleView != null) {
                    bubbleView.setBackground(background(bubbleColor, 50));
                }

                cb.success("Robot actualisé : " + robot);
            });
            return true;
        }

        if ("update".equals(action)) {
            String q = args.optString(0, "Question");
            JSONArray a = args.optJSONArray(1);

            cordova.getActivity().runOnUiThread(() -> {
                try {
                    if (!permitted()) {
                        cb.error("Autorisation de superposition non accordée");
                        return;
                    }

                    createOverlay();

                    if (root.getParent() == null) {
                        wm.addView(root, params);
                    }

                    updateContent(q, a);
                    cb.success("Questions et réponses synchronisées");

                } catch (Exception e) {
                    cb.error("Erreur de synchronisation : " + e.getMessage());
                }
            });

            return true;
        }

        return false;
    }

    @Override
    public void onResume(boolean multitasking) {
        super.onResume(multitasking);

        if (!waitingForPermission) return;

        if (permitted()) {
            waitingForPermission = false;

            cordova.getActivity().runOnUiThread(() -> {
                try {
                    createOverlay();

                    if (root.getParent() == null) {
                        wm.addView(root, params);
                    }
                } catch (Exception e) {
                    android.util.Log.e(
                        "QuestionsOverlay",
                        "Erreur au retour des paramètres",
                        e
                    );
                }
            });
        }
    }

    @Override
    public void onDestroy() {
        try {
            if (root != null && root.getParent() != null) {
                wm.removeView(root);
            }
        } catch (Exception ignored) {}
        super.onDestroy();
    }
}
