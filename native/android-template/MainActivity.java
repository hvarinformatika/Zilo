package com.zilo.reader;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ZiloMonetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
