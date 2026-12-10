package com.tiagolima.agendapersonal;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;

/** Regression coverage for replacing an active workout-rest deadline. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class WorkoutRestRescheduleTest {
    private static final String STUDENT_ID = "student-rest-test";
    private static final String REST_ID = "rest-round-1";
    private Context context;

    @Before public void setUp() throws Exception {
        context = RuntimeEnvironment.getApplication();
        context.getSharedPreferences("agenda_personal_native_alarms", Context.MODE_PRIVATE)
                .edit().clear().commit();
        context.getSharedPreferences("agenda_personal_rest_playback", Context.MODE_PRIVATE)
                .edit().clear().commit();
        JSONObject snapshot = new JSONObject().put("workoutStudents",
                new JSONArray().put(new JSONObject().put("id", STUDENT_ID)));
        assertTrue(AlarmStore.saveSnapshot(context, snapshot));
    }

    @Test public void reducingActiveRestMovesAlarmAndRejectsOldDelivery() throws Exception {
        long original = System.currentTimeMillis() + 120_000L;
        long reduced = System.currentTimeMillis() + 60_000L;
        AlarmScheduler.startWorkoutRest(context, rest(original));

        AlarmScheduler.startWorkoutRest(context, rest(reduced));

        assertEquals(reduced, currentPlan().getLong("triggerAtMillis"));
        assertEquals(1, scheduledAlarmCount());
        assertNull("superseded alarm must not deliver", AlarmScheduler.pending(context, delivery(original)));
        assertNotNull("replacement alarm remains deliverable", AlarmScheduler.pending(context, delivery(reduced)));
    }

    @Test public void increasingActiveRestMovesAlarmAndRejectsOldDelivery() throws Exception {
        long original = System.currentTimeMillis() + 60_000L;
        long extended = System.currentTimeMillis() + 180_000L;
        AlarmScheduler.startWorkoutRest(context, rest(original));

        AlarmScheduler.startWorkoutRest(context, rest(extended));

        assertEquals(extended, currentPlan().getLong("triggerAtMillis"));
        assertEquals(1, scheduledAlarmCount());
        assertNull("superseded alarm must not deliver", AlarmScheduler.pending(context, delivery(original)));
        assertNotNull("replacement alarm remains deliverable", AlarmScheduler.pending(context, delivery(extended)));
    }

    @Test public void duplicateRequestForSameRestKeepsSingleDeadline() throws Exception {
        long deadline = System.currentTimeMillis() + 120_000L;
        AlarmScheduler.startWorkoutRest(context, rest(deadline));

        AlarmScheduler.startWorkoutRest(context, rest(deadline));

        assertEquals(deadline, currentPlan().getLong("triggerAtMillis"));
        assertEquals(1, scheduledAlarmCount());
        assertNotNull(AlarmScheduler.pending(context, delivery(deadline)));
    }

    private JSONObject rest(long trigger) throws Exception {
        return new JSONObject().put("id", REST_ID).put("studentId", STUDENT_ID)
                .put("triggerAtMillis", trigger).put("student", "Aluno de teste")
                .put("exercise", "Exercício de teste");
    }

    private JSONObject currentPlan() {
        return AlarmStore.plan(context, AlarmScheduler.WORKOUT_REST_KEY);
    }

    private int scheduledAlarmCount() {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        return Shadows.shadowOf(manager).getScheduledAlarms().size();
    }

    private Intent delivery(long trigger) {
        return new Intent().putExtra("alarmKey", AlarmScheduler.WORKOUT_REST_KEY)
                .putExtra("classDate", REST_ID).putExtra("triggerAtMillis", trigger);
    }
}
