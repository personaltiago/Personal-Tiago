package com.tiagolima.agendapersonal;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Alarme do aviso de troca de treino (Android 1.217) e, ao ligar o celular ou atualizar o app, a remarcação dele. Ver AvisosTroca. */
public final class AvisoTrocaReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        switch (intent.getAction()) {
            case AvisosTroca.ACAO:
                AvisosTroca.disparar(context, "sim".equals(intent.getStringExtra(AvisosTroca.EXTRA_TESTE)),
                        intent.getLongExtra(AvisosTroca.EXTRA_QUANDO, 0L));
                break;
            case Intent.ACTION_BOOT_COMPLETED:
            case Intent.ACTION_MY_PACKAGE_REPLACED:
            case Intent.ACTION_TIME_CHANGED:
            case Intent.ACTION_TIMEZONE_CHANGED:
            case "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED":
                AvisosTroca.restaurar(context);
                break;
            default:
        }
    }
}
