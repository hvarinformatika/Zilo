package com.zilo.reader;

import android.content.res.Resources;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

/** Read-only Android dynamic color bridge. No wallpaper access or permissions. */
@CapacitorPlugin(name = "ZiloMonet")
public class ZiloMonetPlugin extends Plugin {
    @PluginMethod
    public void getPalette(PluginCall call) {
        JSObject result = new JSObject();
        if (Build.VERSION.SDK_INT < 31) {
            result.put("available", false);
            call.resolve(result);
            return;
        }
        try {
            Resources resources = getActivity().getResources();
            result.put("light", palette(resources, false));
            result.put("dark", palette(resources, true));
            result.put("available", true);
            call.resolve(result);
        } catch (RuntimeException e) {
            // OEMs may not expose all system resources. The web app falls back.
            call.resolve(new JSObject().put("available", false));
        }
    }

    private String tone(Resources r, String family, int shade) {
        int id = r.getIdentifier("system_" + family + "_" + shade, "color", "android");
        if (id == 0) throw new Resources.NotFoundException(family);
        return String.format(Locale.ROOT, "#%06x", r.getColor(id, null) & 0xFFFFFF);
    }

    private JSObject palette(Resources r, boolean dark) {
        JSObject p = new JSObject();
        // Android resources use shade 0 for white and 1000 for black.
        p.put("bg", tone(r, "neutral1", dark ? 900 : 10));
        p.put("s", tone(r, "neutral1", dark ? 800 : 50));
        p.put("line", tone(r, "neutral2", dark ? 700 : 200));
        p.put("ink", tone(r, "neutral1", dark ? 100 : 900));
        p.put("mute", tone(r, "neutral2", dark ? 200 : 700));
        addRole(r, p, "accent1", "ac", "acc", "onacc", dark);
        addRole(r, p, "accent2", "secondary", "secondary-container", "onsecondary-container", dark);
        addRole(r, p, "accent3", "tertiary", "tertiary-container", "ontertiary-container", dark);
        return p;
    }

    private void addRole(Resources r, JSObject p, String family,
                         String foreground, String container, String onContainer, boolean dark) {
        p.put(foreground, tone(r, family, dark ? 200 : 600));
        p.put(container, tone(r, family, dark ? 700 : 100));
        p.put(onContainer, tone(r, family, dark ? 100 : 900));
    }
}
