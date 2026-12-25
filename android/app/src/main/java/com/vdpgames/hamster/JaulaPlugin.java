package com.vdpgames.hamster;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Acelerómetro para mover la jaula. Android no pide permiso para leerlo y se apaga con la app en segundo plano. */
@CapacitorPlugin(name = "Jaula")
public class JaulaPlugin extends Plugin implements SensorEventListener {

    private SensorManager manager;
    private Sensor sensor;
    private boolean wanted = false;

    @Override
    public void load() {
        manager = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        sensor = manager == null ? null : manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
    }

    @PluginMethod
    public void start(PluginCall call) {
        wanted = sensor != null;
        listen(wanted);
        JSObject result = new JSObject();
        result.put("ok", wanted);
        call.resolve(result);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        wanted = false;
        listen(false);
        call.resolve();
    }

    private void listen(boolean on) {
        if (manager == null || sensor == null) return;
        manager.unregisterListener(this);
        if (on) manager.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME);
    }

    @Override
    protected void handleOnPause() {
        listen(false);
        super.handleOnPause();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (wanted) listen(true);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onSensorChanged(SensorEvent event) {
        if (getActivity() == null) return;
        // Android mide la reacción a la gravedad (hacia arriba): se invierte para entregar el vector de gravedad
        JSObject data = new JSObject();
        data.put("x", -event.values[0]);
        data.put("y", -event.values[1]);
        data.put("z", -event.values[2]);
        data.put("r", getActivity().getWindowManager().getDefaultDisplay().getRotation() * 90);
        notifyListeners("tilt", data);
    }

    @Override
    public void onAccuracyChanged(Sensor s, int accuracy) {}
}
