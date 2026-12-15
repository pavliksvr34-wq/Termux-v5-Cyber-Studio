package com.pavliksvr34.cyberstudio.companion;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;

/** Package visibility and permission inspection only; never starts Termux or dispatches work. */
public final class AndroidTermuxPackageChecker implements TermuxPackageChecker {

    private final Context appContext;

    public AndroidTermuxPackageChecker(Context context) {
        this.appContext = context.getApplicationContext();
    }

    @Override
    public Snapshot inspect() {
        boolean installed = false;
        String versionName = null;

        try {
            PackageInfo packageInfo;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                packageInfo = appContext.getPackageManager().getPackageInfo(
                    TERMUX_PACKAGE_NAME,
                    PackageManager.PackageInfoFlags.of(0)
                );
            } else {
                //noinspection deprecation
                packageInfo = appContext.getPackageManager().getPackageInfo(TERMUX_PACKAGE_NAME, 0);
            }
            installed = true;
            versionName = packageInfo.versionName;
        } catch (PackageManager.NameNotFoundException | SecurityException ignored) {
            // A missing or not-visible package is represented honestly as not installed.
        }

        boolean permissionGranted = appContext.checkSelfPermission(RUN_COMMAND_PERMISSION)
            == PackageManager.PERMISSION_GRANTED;
        return new Snapshot(installed, permissionGranted, versionName);
    }
}
