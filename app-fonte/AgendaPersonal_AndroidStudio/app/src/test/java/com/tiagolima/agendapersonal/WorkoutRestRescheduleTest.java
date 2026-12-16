package com.tiagolima.agendapersonal;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;

import java.time.LocalDate;

/**
 * Reagendamento do descanso nativo do professor (AlarmScheduler.startWorkoutRest).
 * Regra: o último pedido válido manda. Um pedido idêntico não duplica nada; qualquer outro pedido válido substitui o descanso
 * em andamento (o alarme antigo some e a entrega com o prazo antigo é recusada); um pedido inválido não toca no descanso válido.
 * O descanso do aluno (startStudentRest) e os alarmes de atendimento não podem mudar.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class WorkoutRestRescheduleTest {
    private static final String STUDENT_ID = "student-rest-test";
    private static final String OTHER_STUDENT_ID = "student-rest-test-2";
    private static final String REST_ID = "rest-round-1";
    private Context context;

    @Before public void setUp() throws Exception {
        context = RuntimeEnvironment.getApplication();
        context.getSharedPreferences("agenda_personal_native_alarms", Context.MODE_PRIVATE).edit().clear().commit();
        context.getSharedPreferences("agenda_personal_rest_playback", Context.MODE_PRIVATE).edit().clear().commit();
        assertTrue(AlarmStore.saveSnapshot(context, agenda(null)));
    }

    // ---------- substituição ----------

    @Test public void startsRestNormally() throws Exception {
        long deadline = now() + 120_000L;
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", deadline));

        assertEquals(deadline, currentPlan().getLong("triggerAtMillis"));
        assertEquals(1, scheduledAlarmCount());
        assertNotNull(AlarmScheduler.pending(context, delivery(REST_ID, deadline)));
    }

    @Test public void reducingActiveRestMovesAlarmAndRejectsOldDelivery() throws Exception {
        long original = now() + 120_000L, reduced = now() + 60_000L;
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", original));

        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", reduced));

        assertEquals(reduced, currentPlan().getLong("triggerAtMillis"));
        assertEquals(1, scheduledAlarmCount());
        assertNull("superseded alarm must not deliver", AlarmScheduler.pending(context, delivery(REST_ID, original)));
        assertNotNull("replacement alarm remains deliverable", AlarmScheduler.pending(context, delivery(REST_ID, reduced)));
    }

    @Test public void increasingActiveRestMovesAlarmAndRejectsOldDelivery() throws Exception {
        long original = now() + 60_000L, extended = now() + 180_000L;
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", original));

        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", extended));

        assertEquals(extended, currentPlan().getLong("triggerAtMillis"));
        assertEquals(1, scheduledAlarmCount());
        assertNull(AlarmScheduler.pending(context, delivery(REST_ID, original)));
        assertNotNull(AlarmScheduler.pending(context, delivery(REST_ID, extended)));
    }

    @Test public void newRestForOtherStudentAndExerciseReplacesTheRunningOne() throws Exception {
        long first = now() + 60_000L, second = now() + 120_000L;
        AlarmScheduler.startWorkoutRest(context, rest("rest-a", STUDENT_ID, "Supino", first));

        AlarmScheduler.startWorkoutRest(context, rest("rest-b", OTHER_STUDENT_ID, "Agachamento", second));

        JSONObject plan = currentPlan();
        assertEquals("rest-b", plan.getString("classDate"));
        assertEquals(OTHER_STUDENT_ID, plan.getString("studentId"));
        assertEquals("Agachamento", plan.getString("exercise"));
        assertEquals(second, plan.getLong("triggerAtMillis"));
        assertEquals(1, scheduledAlarmCount());
        assertNull("the replaced rest must not deliver", AlarmScheduler.pending(context, delivery("rest-a", first)));
        assertNotNull(AlarmScheduler.pending(context, delivery("rest-b", second)));
    }

    @Test public void sameDeadlineButOtherRestIdIsAReplacementNotARepeat() throws Exception {
        long deadline = now() + 90_000L;
        AlarmScheduler.startWorkoutRest(context, rest("rest-a", STUDENT_ID, "Supino", deadline));

        AlarmScheduler.startWorkoutRest(context, rest("rest-b", STUDENT_ID, "Supino", deadline));

        assertEquals("rest-b", currentPlan().getString("classDate"));
        assertEquals(1, scheduledAlarmCount());
        assertNull(AlarmScheduler.pending(context, delivery("rest-a", deadline)));
        assertNotNull(AlarmScheduler.pending(context, delivery("rest-b", deadline)));
    }

    @Test public void successiveChangesKeepOnlyTheLastDeadline() throws Exception {
        long[] deadlines = {now() + 300_000L, now() + 200_000L, now() + 100_000L, now() + 250_000L};
        for (long deadline : deadlines) AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", deadline));

        assertEquals(deadlines[3], currentPlan().getLong("triggerAtMillis"));
        assertEquals(1, scheduledAlarmCount());
        for (int i = 0; i < 3; i++) {
            assertNull("deadline " + i + " was superseded", AlarmScheduler.pending(context, delivery(REST_ID, deadlines[i])));
        }
        assertNotNull(AlarmScheduler.pending(context, delivery(REST_ID, deadlines[3])));
    }

    // ---------- repetição idêntica ----------

    @Test public void identicalRepeatedRequestKeepsSingleAlarmAndSamePlan() throws Exception {
        long deadline = now() + 120_000L;
        JSONObject request = rest(REST_ID, STUDENT_ID, "Supino", deadline);
        AlarmScheduler.startWorkoutRest(context, request);
        String before = currentPlan().toString();

        AlarmScheduler.startWorkoutRest(context, request);
        AlarmScheduler.startWorkoutRest(context, request);

        assertEquals(before, currentPlan().toString());
        assertEquals(1, scheduledAlarmCount());
        assertNotNull(AlarmScheduler.pending(context, delivery(REST_ID, deadline)));
    }

    @Test public void identicalRepeatRearmsAnAlarmThatIsMissingFromTheAlarmManager() throws Exception {
        long deadline = now() + 120_000L;
        JSONObject request = rest(REST_ID, STUDENT_ID, "Supino", deadline);
        AlarmScheduler.startWorkoutRest(context, request);
        // O plano continua gravado, mas o alarme sumiu do sistema: a repetição não pode ser tratada como "já programado".
        Intent sameIntent = new Intent(context, AlarmReceiver.class).setAction("com.tiagolima.agendapersonal.LESSON_ALARM")
                .setData(Uri.parse("agenda-personal://alarm/" + Uri.encode(AlarmScheduler.WORKOUT_REST_KEY)));
        PendingIntent armed = PendingIntent.getBroadcast(context, 0, sameIntent, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        assertNotNull("the alarm must be armed before it is removed", armed);
        alarmManager().cancel(armed);
        armed.cancel();
        assertEquals(0, scheduledAlarmCount());

        AlarmScheduler.startWorkoutRest(context, request);

        assertEquals(1, scheduledAlarmCount());
        assertEquals(deadline, currentPlan().getLong("triggerAtMillis"));
    }

    // ---------- cancelamento ----------

    @Test public void cancelBeforeTheEndRemovesAlarmPlanNotificationAndDelivery() throws Exception {
        long deadline = now() + 120_000L;
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", deadline));
        notificationManager().notify(AlarmScheduler.WORKOUT_REST_KEY, AlarmScheduler.NOTIFICATION_ID,
                new Notification.Builder(context, AlarmReceiver.WORKOUT_REST_CHANNEL_ID).setSmallIcon(android.R.drawable.ic_lock_idle_alarm).build());

        AlarmScheduler.cancelWorkoutRest(context);

        assertNull(currentPlan());
        assertEquals(0, scheduledAlarmCount());
        assertEquals(0, Shadows.shadowOf(notificationManager()).size());
        assertNull(AlarmScheduler.pending(context, delivery(REST_ID, deadline)));
    }

    @Test public void cancelFollowedByNewRestRejectsTheCancelledOne() throws Exception {
        long cancelled = now() + 60_000L, fresh = now() + 180_000L;
        AlarmScheduler.startWorkoutRest(context, rest("rest-a", STUDENT_ID, "Supino", cancelled));
        AlarmScheduler.cancelWorkoutRest(context);

        AlarmScheduler.startWorkoutRest(context, rest("rest-b", STUDENT_ID, "Supino", fresh));

        assertEquals(fresh, currentPlan().getLong("triggerAtMillis"));
        assertEquals(1, scheduledAlarmCount());
        assertNull(AlarmScheduler.pending(context, delivery("rest-a", cancelled)));
        assertNotNull(AlarmScheduler.pending(context, delivery("rest-b", fresh)));
    }

    // ---------- entrega duplicada ----------

    @Test public void aDeliveredRestCannotBeDeliveredTwice() throws Exception {
        long deadline = now() + 120_000L;
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", deadline));
        JSONObject plan = AlarmScheduler.pending(context, delivery(REST_ID, deadline));
        assertNotNull(plan);

        assertTrue(AlarmScheduler.complete(context, plan));

        assertNull("the plan is consumed by the first delivery", AlarmScheduler.pending(context, delivery(REST_ID, deadline)));
        assertFalse("a second delivery of the same rest must be refused", AlarmScheduler.complete(context, plan));
    }

    // ---------- pedido inválido ----------

    @Test public void invalidRequestDuringAValidRestChangesNothing() throws Exception {
        long deadline = now() + 120_000L;
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", deadline));
        String before = currentPlan().toString();

        expectInvalid(rest("rest-late", STUDENT_ID, "Remada", now() - 5_000L));          // prazo vencido
        expectInvalid(rest("rest-far", STUDENT_ID, "Remada", now() + 4_000_000L));       // prazo acima de 1 hora
        expectInvalid(rest("rest-ghost", "student-that-does-not-exist", "Remada", now() + 60_000L));   // aluno inexistente

        assertEquals(before, currentPlan().toString());
        assertEquals(1, scheduledAlarmCount());
        assertNotNull(AlarmScheduler.pending(context, delivery(REST_ID, deadline)));
    }

    // ---------- coexistência ----------

    @Test public void teacherRescheduleDoesNotTouchTheStudentRest() throws Exception {
        long studentDeadline = now() + 100_000L;
        AlarmScheduler.startStudentRest(context, studentDeadline, "Supino");
        String studentPlan = AlarmStore.plan(context, AlarmScheduler.STUDENT_REST_KEY).toString();

        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", now() + 120_000L));
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", now() + 60_000L));

        assertEquals(studentPlan, AlarmStore.plan(context, AlarmScheduler.STUDENT_REST_KEY).toString());
        assertEquals(2, scheduledAlarmCount());
    }

    @Test public void teacherRescheduleDoesNotTouchLessonAlarms() throws Exception {
        String date = LocalDate.now().plusDays(1).toString();
        JSONObject agenda = agenda(new JSONObject().put("id", "lesson-1").put("date", date).put("time", "10:00")
                .put("lead", 15).put("repeat", "none").put("student", "Aluna de teste"));
        AlarmScheduler.synchronize(context, agenda);
        JSONObject lessonBefore = AlarmStore.plan(context, "lesson-1|once");
        assertNotNull("the lesson alarm must exist before the test starts", lessonBefore);
        int alarmsBefore = scheduledAlarmCount();

        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", now() + 120_000L));
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", now() + 60_000L));
        AlarmScheduler.cancelWorkoutRest(context);

        assertEquals(lessonBefore.toString(), AlarmStore.plan(context, "lesson-1|once").toString());
        assertEquals(alarmsBefore, scheduledAlarmCount());
    }

    // ---------- permissões e som ----------

    @Test public void withoutExactAlarmPermissionTheRescheduleStillReplacesTheAlarm() throws Exception {
        Shadows.shadowOf(alarmManager()).setCanScheduleExactAlarms(false);
        long original = now() + 120_000L, reduced = now() + 60_000L;
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", original));

        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", reduced));

        assertEquals(reduced, currentPlan().getLong("triggerAtMillis"));
        assertEquals(1, scheduledAlarmCount());
        assertNull(AlarmScheduler.pending(context, delivery(REST_ID, original)));
    }

    @Test public void rescheduleKeepsTheRestSoundChannelAndTheAccentColour() throws Exception {
        String channelBefore = AudioSettings.restChannelId(context);
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", now() + 120_000L));
        AlarmScheduler.startWorkoutRest(context, rest(REST_ID, STUDENT_ID, "Supino", now() + 60_000L));

        assertEquals(channelBefore, AudioSettings.restChannelId(context));
        assertEquals("#9CC72C", currentPlan().getString("accent"));
    }

    // ---------- apoio ----------

    private void expectInvalid(JSONObject request) throws Exception {
        try {
            AlarmScheduler.startWorkoutRest(context, request);
            fail("an invalid request must be refused: " + request);
        } catch (IllegalArgumentException expected) {
            // recusado antes de qualquer alteração
        }
    }

    private static long now() { return System.currentTimeMillis(); }

    private JSONObject agenda(JSONObject lesson) throws Exception {
        JSONArray lessons = new JSONArray();
        if (lesson != null) lessons.put(lesson);
        return new JSONObject().put("lessons", lessons).put("occurrenceStatus", new JSONObject())
                .put("students", new JSONArray())
                .put("workoutStudents", new JSONArray()
                        .put(new JSONObject().put("id", STUDENT_ID))
                        .put(new JSONObject().put("id", OTHER_STUDENT_ID)));
    }

    private JSONObject rest(String id, String studentId, String exercise, long trigger) throws Exception {
        return new JSONObject().put("id", id).put("studentId", studentId).put("triggerAtMillis", trigger)
                .put("student", "Aluno de teste").put("exercise", exercise);
    }

    private JSONObject currentPlan() { return AlarmStore.plan(context, AlarmScheduler.WORKOUT_REST_KEY); }

    private AlarmManager alarmManager() { return (AlarmManager) context.getSystemService(Context.ALARM_SERVICE); }

    private NotificationManager notificationManager() {
        return (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
    }

    private int scheduledAlarmCount() { return Shadows.shadowOf(alarmManager()).getScheduledAlarms().size(); }

    private Intent delivery(String restId, long trigger) {
        return new Intent().putExtra("alarmKey", AlarmScheduler.WORKOUT_REST_KEY)
                .putExtra("classDate", restId).putExtra("triggerAtMillis", trigger);
    }
}
