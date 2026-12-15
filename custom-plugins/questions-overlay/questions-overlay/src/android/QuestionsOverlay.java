package com.questions.overlay;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.apache.cordova.CordovaPlugin;
import org.apache.cordova.CallbackContext;
import org.json.JSONArray;
import org.json.JSONException;

public class QuestionsOverlay extends CordovaPlugin {

    @Override
    public boolean execute(String action, JSONArray args,
                           CallbackContext callback) throws JSONException {

        if ("requestPermission".equals(action)) {
            if (Build.VERSION.SDK_INT >= 23 &&
                !Settings.canDrawOverlays(cordova.getActivity())) {

                Intent intent = new Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" +
                    cordova.getActivity().getPackageName())
                );

                cordova.getActivity().startActivity(intent);
                callback.success("Autorisation à accorder dans Android");
            } else {
                callback.success("Autorisation accordée");
            }
            return true;
        }

        if ("show".equals(action)) {
            callback.error("Bulle flottante à implémenter");
            return true;
        }

        if ("hide".equals(action)) {
            callback.success("Masquée");
            return true;
        }

        return false;
    }
}
