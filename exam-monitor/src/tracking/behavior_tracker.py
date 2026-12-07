import time


class BehaviorTracker:
    def __init__(self):
        self.warning_count = 0
        self.suspicion_score = 0.0  # 0.0 to 100.0

        self.event_counts = {
            "EYE_LEFT": 0,
            "EYE_RIGHT": 0,
            "NO_FACE": 0,
            "MULTIPLE_FACES": 0,
        }

        self.current_state = None
        self.state_start_time = None
        self.last_warning_time = 0

        self.no_face_duration = 2.5       # face must be gone for 2.5s
        self.warning_cooldown = 2.0       # at least 2s between warnings
        self.gaze_suspicious_duration = 4.5  # prolonged gaze: hold for 4.5s

        self.suspicion_weights = {
            "EYE_LEFT": 3.0,
            "EYE_RIGHT": 3.0,
            "NO_FACE": 10.0,
            "MULTIPLE_FACES": 20.0,
        }

        # Independent gaze timers — not affected by face detection state
        self.gaze_left_start  = None
        self.gaze_right_start = None
        self.last_gaze_warning_time = 0

        # Screenshot support
        self.pending_screenshot = False
        self.pending_screenshot_reason = None

    def update(self, pose_data, face_detected, gaze_data=None, face_count=1):
        now = time.time()

        # Multiple faces — warn immediately but still respect cooldown
        if face_count > 1:
            self._update_state("MULTIPLE_FACES", now)
            gaze_warning = self._check_gaze_warning(now, gaze_data)
            head_warning  = self._check_warning(now)
            return gaze_warning if gaze_warning is not None else head_warning

        # No face detected
        if not face_detected:
            self._update_state("NO_FACE", now)
        else:
            self._update_state(None, now)

        gaze_warning = self._check_gaze_warning(now, gaze_data)
        head_warning  = self._check_warning(now)
        return gaze_warning if gaze_warning is not None else head_warning

    def _update_state(self, new_state, now):
        if new_state != self.current_state:
            self.current_state = new_state
            self.state_start_time = now

    def _check_warning(self, now):
        if self.current_state is None or self.state_start_time is None:
            return None

        duration = now - self.state_start_time

        if now - self.last_warning_time < self.warning_cooldown:
            return None

        triggered = False
        if self.current_state == "MULTIPLE_FACES":
            triggered = True
        elif self.current_state == "NO_FACE":
            triggered = duration >= self.no_face_duration

        if triggered:
            return self._create_warning(self.current_state, now)

        return None

    def _check_gaze_warning(self, now, gaze_data):
        """
        Independent gaze timer — runs parallel to face detection.
        Fires after gaze_suspicious_duration of continuous LEFT or RIGHT gaze.
        """
        if gaze_data is None:
            self.gaze_left_start  = None
            self.gaze_right_start = None
            return None

        gaze = gaze_data["gaze"]

        if gaze == "LEFT":
            if self.gaze_left_start is None:
                self.gaze_left_start = now
            self.gaze_right_start = None
        elif gaze == "RIGHT":
            if self.gaze_right_start is None:
                self.gaze_right_start = now
            self.gaze_left_start = None
        else:
            self.gaze_left_start  = None
            self.gaze_right_start = None
            return None

        if now - self.last_gaze_warning_time < self.warning_cooldown:
            return None

        if gaze == "LEFT" and self.gaze_left_start is not None:
            if now - self.gaze_left_start >= self.gaze_suspicious_duration:
                self.gaze_left_start = now
                self.last_gaze_warning_time = now
                return self._create_warning("EYE_LEFT", now)

        if gaze == "RIGHT" and self.gaze_right_start is not None:
            if now - self.gaze_right_start >= self.gaze_suspicious_duration:
                self.gaze_right_start = now
                self.last_gaze_warning_time = now
                return self._create_warning("EYE_RIGHT", now)

        return None

    def _create_warning(self, event_type, now):
        self.warning_count += 1
        self.event_counts[event_type] += 1
        self.last_warning_time = now

        weight = self.suspicion_weights.get(event_type, 5.0)
        self.suspicion_score = min(100.0, self.suspicion_score + weight)

        self.pending_screenshot = True
        self.pending_screenshot_reason = event_type

        return {
            "type": event_type,
            "timestamp": now,
            "warning_number": self.warning_count,
            "suspicion_score": round(self.suspicion_score, 1),
        }

    def consume_screenshot_flag(self):
        if self.pending_screenshot:
            reason = self.pending_screenshot_reason
            self.pending_screenshot = False
            self.pending_screenshot_reason = None
            return reason
        return None

    def get_risk_level(self):
        if self.suspicion_score < 20:
            return "LOW"
        elif self.suspicion_score < 50:
            return "MEDIUM"
        elif self.suspicion_score < 80:
            return "HIGH"
        else:
            return "CRITICAL"

    def get_summary(self):
        return {
            "total_warnings": self.warning_count,
            "suspicion_score": round(self.suspicion_score, 1),
            "risk_level": self.get_risk_level(),
            "event_summary": self.event_counts,
        }
