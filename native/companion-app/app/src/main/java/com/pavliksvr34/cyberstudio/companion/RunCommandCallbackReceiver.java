package com.pavliksvr34.cyberstudio.companion;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Private, intentionally inert callback scaffold; no RUN_COMMAND request is created in this stage. */
public final class RunCommandCallbackReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        // Deliberately no-op. Result validation and persistence require a later reviewed stage.
    }
}
