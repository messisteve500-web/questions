package com.questions.overlay;

import android.content.ClipData;
import android.content.ClipboardManager;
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
import android.widget.Toast;

import org.apache.cordova.CordovaPlugin;
import org.apache.cordova.CallbackContext;
import org.json.JSONArray;
import org.json.JSONException;

public class QuestionsOverlay extends CordovaPlugin {

    private WindowManager wm;
    private LinearLayout root, panel, contentContainer;
    private TextView questionView;
    private WindowManager.LayoutParams params;
    private Button bubbleView, refreshButton;

    private String question = "Questions pour faire connaissance";
    private boolean expanded = false;
    private boolean waitingForPermission = false;
    private int bubbleColor = Color.rgb(30, 136, 229);

    private int dp(float value) {
        return (int) (value * cordova.getActivity()
                .getResources().getDisplayMetrics().density);
    }

    private int colorForRobot(String robot) {
        switch (robot) {
            case "neon": return Color.rgb(0, 220, 180);
            case "violet": return Color.rgb(145, 70, 230);
            case "blue-neon": return Color.rgb(0, 180, 255);
            case "violet-neon": return Color.rgb(190, 0, 255);
            case "red": return Color.rgb(220, 45, 65);
            case "black": return Color.rgb(25, 25, 30);
            default: return Color.rgb(30, 136, 229);
        }
    }

    private GradientDrawable background(int color, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radius));
        return d;
    }

    private GradientDrawable borderBackground(
            int color, int borderColor, int radius) {
        GradientDrawable d = background(color, radius);
        d.setStroke(dp(1), borderColor);
        return d;
    }

    private TextView text(String value, int size, int color) {
        TextView t = new TextView(cordova.getActivity());
        t.setText(value);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setPadding(dp(10), dp(8), dp(10), dp(8));
        return t;
    }

    private boolean permitted() {
        return Build.VERSION.SDK_INT < 23 ||
                Settings.canDrawOverlays(cordova.getActivity());
    }

    private void copyQuestion(String value) {
        try {
            ClipboardManager clipboard =
                    (ClipboardManager) cordova.getActivity()
                    .getSystemService(Context.CLIPBOARD_SERVICE);

            clipboard.setPrimaryClip(
                    ClipData.newPlainText("Question", value));

            Toast.makeText(
                    cordova.getActivity(),
                    "Question copiée !",
                    Toast.LENGTH_SHORT
            ).show();

        } catch (Exception e) {
            Toast.makeText(
                    cordova.getActivity(),
                    "Copie impossible",
                    Toast.LENGTH_SHORT
            ).show();
        }
    }

    private void addQuestionCard(String value, int number) {
        Context c = cordova.getActivity();

        LinearLayout card = new LinearLayout(c);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(Gravity.CENTER_VERTICAL);
        card.setPadding(dp(8), dp(7), dp(8), dp(7));
        card.setBackground(borderBackground(
                Color.rgb(35, 39, 62),
                Color.rgb(75, 75, 125),
                14
        ));

        LinearLayout.LayoutParams cardParams =
                new LinearLayout.LayoutParams(
                        -1, -2
                );
        cardParams.setMargins(0, 0, 0, dp(9));

        TextView numberView = text(
                String.valueOf(number),
                13,
                Color.rgb(120, 190, 255)
        );
        numberView.setTypeface(null, Typeface.BOLD);

        TextView questionText = text(value, 14, Color.WHITE);
        questionText.setPadding(dp(7), dp(6), dp(7), dp(6));

        LinearLayout.LayoutParams textParams =
                new LinearLayout.LayoutParams(0, -2, 1f);

        Button copy = new Button(c);
        copy.setText("Copier");
        copy.setTextSize(10);
        copy.setTextColor(Color.WHITE);
        copy.setAllCaps(false);
        copy.setPadding(dp(5), 0, dp(5), 0);
        copy.setBackground(background(
                Color.rgb(90, 65, 180), 10
        ));
        copy.setOnClickListener(v -> copyQuestion(value));

        card.addView(numberView);
        card.addView(questionText, textParams);
        card.addView(copy);

        contentContainer.addView(card, cardParams);
    }

    private void createOverlay() {
        if (root != null) return;

        Context c = cordova.getActivity();

        String savedRobot = c.getSharedPreferences(
                "QuestionsOverlay", Context.MODE_PRIVATE
        ).getString("robot", "blue");

        bubbleColor = colorForRobot(savedRobot);

        wm = (WindowManager) c.getSystemService(
                Context.WINDOW_SERVICE
        );

        root = new LinearLayout(c);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.RIGHT);
        root.setPadding(dp(5), dp(5), dp(5), dp(5));

        panel = new LinearLayout(c);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(12), dp(10), dp(12), dp(10));
        panel.setBackground(borderBackground(
                Color.rgb(19, 21, 39),
                Color.rgb(105, 75, 190),
                22
        ));

        int screenWidth = c.getResources()
                .getDisplayMetrics().widthPixels;
        int screenHeight = c.getResources()
                .getDisplayMetrics().heightPixels;

        int panelWidth = Math.min(dp(340), screenWidth - dp(24));
        int panelHeight = Math.min(dp(500), screenHeight - dp(200));

        panel.setLayoutParams(new LinearLayout.LayoutParams(
                Math.max(dp(220), panelWidth),
                Math.max(dp(300), panelHeight)
        ));

        // En-tête
        LinearLayout header = new LinearLayout(c);
        header.setGravity(Gravity.CENTER_VERTICAL);

        TextView title = text("🤖 Questions AI", 18, Color.WHITE);
        title.setTypeface(null, Typeface.BOLD);

        header.addView(title, new LinearLayout.LayoutParams(
                0, -2, 1f
        ));

        Button close = new Button(c);
        close.setText("✕");
        close.setTextColor(Color.WHITE);
        close.setTextSize(17);
        close.setBackground(background(
                Color.rgb(65, 48, 95), 30
        ));
        close.setOnClickListener(v -> togglePanel());

        header.addView(close, new LinearLayout.LayoutParams(
                dp(42), dp(42)
        ));

        panel.addView(header);

        TextView subtitle = text(
                "Tes idées de conversation, générées par Gemini",
                11,
                Color.rgb(165, 170, 205)
        );
        panel.addView(subtitle);

        questionView = text(
                question, 15, Color.rgb(140, 195, 255)
        );
        questionView.setTypeface(null, Typeface.BOLD);
        panel.addView(questionView);

        // Zone défilante des questions
        ScrollView scroll = new ScrollView(c);
        scroll.setFillViewport(false);

        contentContainer = new LinearLayout(c);
        contentContainer.setOrientation(LinearLayout.VERTICAL);
        contentContainer.setPadding(
                dp(2), dp(5), dp(2), dp(5)
        );

        scroll.addView(contentContainer);

        panel.addView(scroll, new LinearLayout.LayoutParams(
                -1, 0, 1f
        ));

        // Bouton de génération Gemini
        refreshButton = new Button(c);
        refreshButton.setText("↻  Changer les questions");
        refreshButton.setTextColor(Color.WHITE);
        refreshButton.setTextSize(13);
        refreshButton.setAllCaps(false);
        refreshButton.setTypeface(null, Typeface.BOLD);
        refreshButton.setBackground(background(
                Color.rgb(105, 65, 205), 15
        ));

        LinearLayout.LayoutParams refreshParams =
                new LinearLayout.LayoutParams(-1, dp(48));
        refreshParams.setMargins(0, dp(8), 0, dp(3));

        panel.addView(refreshButton, refreshParams);

        refreshButton.setOnClickListener(v -> {
            refreshButton.setEnabled(false);
            refreshButton.setText("⏳ Gemini réfléchit...");
            triggerRefresh();
        });

        root.addView(panel);
        panel.setVisibility(View.GONE);

        // Bulle flottante réduite
        bubbleView = new Button(c);
        bubbleView.setText("🤖");
        bubbleView.setTextSize(18);
        bubbleView.setTextColor(Color.WHITE);
        bubbleView.setPadding(0, 0, 0, 0);
        bubbleView.setBackground(background(bubbleColor, 50));

        root.addView(bubbleView, new LinearLayout.LayoutParams(
                dp(44), dp(44)
        ));

        params = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                Build.VERSION.SDK_INT >= 26
                        ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                        : WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
        );

        params.gravity = Gravity.TOP | Gravity.RIGHT;
        params.x = dp(12);
        params.y = dp(180);

        // Déplacement de la bulle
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
                        int dx = (int) (downX - e.getRawX());
                        int dy = (int) (e.getRawY() - downY);

                        if (Math.abs(dx) > dp(5) ||
                                Math.abs(dy) > dp(5)) {
                            moved = true;
                        }

                        params.x = Math.max(0, startX + dx);
                        params.y = Math.max(0, startY + dy);

                        try {
                            wm.updateViewLayout(root, params);
                        } catch (Exception ignored) {}

                        return true;

                    case MotionEvent.ACTION_UP:
                        if (!moved) togglePanel();
                        return true;
                }
                return false;
            }
        });
    }

    private void triggerRefresh() {
        cordova.getActivity().runOnUiThread(() -> {
            try {
                if (webView != null && webView.getEngine() != null) {
                    webView.getEngine().evaluateJavascript(
                            "window.dispatchEvent(new Event('questionsOverlayRefresh'));",
                            null
                    );
                } else {
                    resetRefreshButton();
                }
            } catch (Exception e) {
                resetRefreshButton();
            }
        });
    }

    private void resetRefreshButton() {
        if (refreshButton != null) {
            refreshButton.setEnabled(true);
            refreshButton.setText("↻  Changer les questions");
        }
    }

    private void togglePanel() {
        if (panel == null) return;

        expanded = !expanded;
        panel.setVisibility(
                expanded ? View.VISIBLE : View.GONE
        );
    }

    private void updateContent(String q, JSONArray questions) {
        question = q;

        if (questionView != null) {
            questionView.setText(question);
        }

        if (contentContainer == null) return;

        contentContainer.removeAllViews();

        if (questions != null) {
            for (int i = 0; i < questions.length(); i++) {
                String value = questions.optString(i, "").trim();

                if (!value.isEmpty()) {
                    addQuestionCard(value, i + 1);
                }
            }
        }

        resetRefreshButton();
    }

    private void updateTextContent(String value) {
        question = "🤖 Réponse Gemini";

        if (questionView != null) {
            questionView.setText(question);
        }

        if (contentContainer != null) {
            contentContainer.removeAllViews();

            TextView answer = text(value, 14, Color.WHITE);
            answer.setPadding(dp(10), dp(12), dp(10), dp(12));

            contentContainer.addView(answer);
        }

        resetRefreshButton();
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
                contentContainer = null;
                refreshButton = null;
                expanded = false;

                cb.success("Bulle masquée");

            } catch (Exception e) {
                cb.error(e.getMessage());
            }
        });
    }

    @Override
    public boolean execute(
            String action,
            JSONArray args,
            CallbackContext cb
    ) throws JSONException {

        if ("requestPermission".equals(action)) {
            if (permitted()) {
                cb.success("Autorisation déjà accordée");
            } else {
                waitingForPermission = true;

                Intent intent = new Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" +
                                cordova.getActivity().getPackageName())
                );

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
                    bubbleView.setBackground(
                            background(bubbleColor, 50)
                    );
                }

                cb.success("Robot actualisé : " + robot);
            });
            return true;
        }

        if ("update".equals(action)) {
            String q = args.optString(
                    0, "Questions pour faire connaissance"
            );
            JSONArray questions = args.optJSONArray(1);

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

                    updateContent(q, questions);
                    expanded = true;
                    panel.setVisibility(View.VISIBLE);

                    cb.success("Questions synchronisées");

                } catch (Exception e) {
                    cb.error("Erreur de synchronisation : " +
                            e.getMessage());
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
