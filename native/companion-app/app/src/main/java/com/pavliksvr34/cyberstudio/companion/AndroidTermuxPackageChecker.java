package com.pavliksvr34.cyberstudio.companion;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.PermissionInfo;
import android.content.pm.ResolveInfo;
import android.content.pm.ServiceInfo;
import android.os.Build;

/** Inspects package, exported service, and permission state only; it does not modify Termux. */
public final class AndroidTermuxPackageChecker implements TermuxPackageChecker {

    private static final String RUN_COMMAND_ACTION = "com.termux.RUN_COMMAND";
    private final Context appContext;

    public AndroidTermuxPackageChecker(Context context) {
        this.appContext = context.getApplicationContext();
    }

    @Override
    public Snapshot inspect() {
        boolean installed = false;
        String versionName = null;
        PackageManager packageManager = appContext.getPackageManager();

        try {
            PackageInfo packageInfo;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                packageInfo = packageManager.getPackageInfo(
                    TERMUX_PACKAGE_NAME,
                    PackageManager.PackageInfoFlags.of(0)
                );
            } else {
                //noinspection deprecation
                packageInfo = packageManager.getPackageInfo(TERMUX_PACKAGE_NAME, 0);
            }
            installed = true;
            versionName = packageInfo.versionName;
        } catch (PackageManager.NameNotFoundException | SecurityException ignored) {
            // A missing or not-visible package is represented honestly as not installed.
        }

        boolean permissionDeclared = installed && isRunCommandPermissionDeclared(packageManager);
        boolean permissionGranted = permissionDeclared
            && appContext.checkSelfPermission(RUN_COMMAND_PERMISSION) == PackageManager.PERMISSION_GRANTED;
        boolean serviceAvailable = installed && isRunCommandServiceAvailable(packageManager);
        return new Snapshot(installed, permissionDeclared, permissionGranted, serviceAvailable, versionName);
    }

    private boolean isRunCommandPermissionDeclared(PackageManager packageManager) {
        try {
            // PackageManager exposes the int overload for PermissionInfo across supported API levels.
            //noinspection deprecation
            PermissionInfo permissionInfo = packageManager.getPermissionInfo(RUN_COMMAND_PERMISSION, 0);
            return TERMUX_PACKAGE_NAME.equals(permissionInfo.packageName);
        } catch (PackageManager.NameNotFoundException | SecurityException ignored) {
            return false;
        }
    }

    private boolean isRunCommandServiceAvailable(PackageManager packageManager) {
        Intent intent = new Intent(RUN_COMMAND_ACTION)
            .setComponent(new ComponentName(TERMUX_PACKAGE_NAME, RUN_COMMAND_SERVICE_CLASS));
        try {
            ResolveInfo resolved = packageManager.resolveService(intent, 0);
            ServiceInfo service = resolved == null ? null : resolved.serviceInfo;
            return service != null && service.enabled && service.exported
                && RUN_COMMAND_PERMISSION.equals(service.permission);
        } catch (RuntimeException ignored) {
            return false;
        }
    }
}
