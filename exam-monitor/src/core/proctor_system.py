"""
proctor_system.py
──────────────────
Orchestrates the full detection pipeline:

  STAGE 1  Traditional CV  (TraditionalCVDetector)
           • Gaussian blur + histogram equalisation  (preprocessing)
           • Haar Cascade                            (primary face detection)
           • Adaptive threshold + contour detection  (eye region analysis)
           • CamShift                                (inter-frame head tracking)

  STAGE 2  Deep Learning verification  (FaceMeshDetector / MediaPipe)
           • Confirms faces found by Haar
           • Extracts 478 precise landmarks for pose/gaze estimation

  STAGE 3  Pose & gaze estimation
           • solvePnP → Rodrigues → Euler angles    (HeadPoseEstimator)
           • Iris-ratio analysis                     (EyeGazeEstimator)

  STAGE 4  Behaviour analysis & reporting
           • Suspicion scoring, warning logic        (BehaviorTracker)
           • JSON report + screenshots               (ReportLogger)
"""

import cv2
import time
import tkinter as tk
from tkinter import messagebox
from datetime import datetime

from src.detectors.traditional_cv_detector import TraditionalCVDetector
from src.detectors.face_mesh_detector import FaceMeshDetector
from src.detectors.head_pose_estimator import HeadPoseEstimator
from src.detectors.eye_gaze_estimator import EyeGazeEstimator
from src.tracking.behavior_tracker import BehaviorTracker
from src.utils.report_logger import ReportLogger


# ─────────────────────────────────────────────
# Colour palette
# ─────────────────────────────────────────────
TK_BG      = "#0a0e1a"
TK_PANEL   = "#0f1626"
TK_ACCENT  = "#1e90ff"
TK_TEXT    = "#c9d6e8"
TK_SUBTEXT = "#4a5568"
TK_OK      = "#00c853"
TK_WARN    = "#e53935"
TK_MID     = "#ff8f00"

CV_PANEL   = (38, 22, 15)
CV_ACCENT  = (255, 144, 30)
CV_TEXT    = (232, 214, 201)
CV_SUBTEXT = (104, 85, 74)
CV_OK      = (83, 200, 0)
CV_WARN    = (53, 57, 229)
CV_MID     = (0, 143, 255)
CV_WHITE   = (240, 240, 240)
CV_DIVIDER = (60, 45, 35)
CV_HAAR    = (0, 200, 255)     # cyan  – Haar box
CV_CAM     = (0, 255, 180)     # green – CamShift ellipse
CV_EYE     = (255, 180, 0)     # amber – contour eye boxes

GRACE_PERIOD = 30

FONT      = cv2.FONT_HERSHEY_SIMPLEX
FONT_MONO = ("Courier New", 11)
FONT_BOLD = ("Courier New", 13, "bold")


# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────
def _draw_panel(frame, x, y, w, h, alpha=0.80):
    sub  = frame[y:y+h, x:x+w]
    rect = sub.copy()
    rect[:] = CV_PANEL
    cv2.addWeighted(rect, alpha, sub, 1 - alpha, 0, sub)
    frame[y:y+h, x:x+w] = sub
    cv2.rectangle(frame, (x, y), (x+w-1, y+h-1), CV_ACCENT, 1)


def _text(frame, msg, x, y, color=CV_TEXT, scale=0.55, thickness=1):
    cv2.putText(frame, msg, (x, y), FONT, scale, color, thickness, cv2.LINE_AA)


def _badge(frame, msg, x, y, bg_color, text_color=(10, 14, 26), scale=0.48):
    (tw, th), _ = cv2.getTextSize(msg, FONT, scale, 1)
    pad = 5
    cv2.rectangle(frame, (x - pad, y - th - pad), (x + tw + pad, y + pad), bg_color, -1)
    cv2.putText(frame, msg, (x, y), FONT, scale, text_color, 1, cv2.LINE_AA)


# ─────────────────────────────────────────────
# Session Setup Dialog
# ─────────────────────────────────────────────
class SessionSetupDialog:
    def __init__(self):
        self.result = None
        self.root   = tk.Tk()
        self.root.title("Smart Exam Proctor")
        self.root.configure(bg=TK_BG)
        self.root.resizable(False, False)
        w, h = 500, 410
        sw, sh = self.root.winfo_screenwidth(), self.root.winfo_screenheight()
        self.root.geometry(f"{w}x{h}+{(sw-w)//2}+{(sh-h)//2}")
        self._build()
        self.root.protocol("WM_DELETE_WINDOW", self._cancel)
        self.root.mainloop()

    def _field(self, parent, label, default=""):
        tk.Label(parent, text=label.upper(), bg=TK_BG,
                 fg=TK_SUBTEXT, font=("Courier New", 9, "bold")).pack(anchor="w", pady=(14, 3))
        e = tk.Entry(parent, bg=TK_PANEL, fg=TK_TEXT,
                     insertbackground=TK_ACCENT, font=FONT_MONO,
                     relief="flat", highlightthickness=1,
                     highlightbackground=TK_SUBTEXT, highlightcolor=TK_ACCENT)
        e.pack(fill="x", ipady=7)
        if default:
            e.insert(0, default)
        return e

    def _build(self):
        tk.Frame(self.root, bg=TK_ACCENT, height=4).pack(fill="x")
        tk.Label(self.root, text="SMART EXAM PROCTOR",
                 bg=TK_BG, fg=TK_ACCENT,
                 font=("Courier New", 18, "bold")).pack(pady=(28, 2))
        tk.Label(self.root, text="Session Initialisation",
                 bg=TK_BG, fg=TK_SUBTEXT, font=FONT_MONO).pack()
        tk.Frame(self.root, bg=TK_SUBTEXT, height=1).pack(fill="x", padx=36, pady=16)

        body = tk.Frame(self.root, bg=TK_BG)
        body.pack(fill="x", padx=40)
        self.id_entry   = self._field(body, "Student ID")
        self.name_entry = self._field(body, "Student Name")
        self.dur_entry  = self._field(body, "Exam Duration (minutes)", "60")

        # Canvas-based button — reliable height on all platforms
        btn_canvas = tk.Canvas(self.root, width=260, height=48,
                               bg=TK_ACCENT, highlightthickness=0, cursor="hand2")
        btn_canvas.pack(pady=28)
        btn_canvas.create_rectangle(0, 0, 260, 48, fill=TK_ACCENT, outline="")
        btn_canvas.create_text(130, 24, text="START SESSION →",
                               fill=TK_BG, font=("Courier New", 13, "bold"))
        btn_canvas.bind("<Button-1>", lambda e: self._start())
        btn_canvas.bind("<Enter>",  lambda e: btn_canvas.config(bg="#1565c0"))
        btn_canvas.bind("<Leave>",  lambda e: btn_canvas.config(bg=TK_ACCENT))

    def _start(self):
        sid  = self.id_entry.get().strip()
        name = self.name_entry.get().strip()
        dur  = self.dur_entry.get().strip()
        if not sid:
            messagebox.showerror("Missing", "Please enter a Student ID.", parent=self.root); return
        if not name:
            messagebox.showerror("Missing", "Please enter a Student Name.", parent=self.root); return
        try:
            dur = int(dur)
            if dur <= 0: raise ValueError
        except ValueError:
            messagebox.showerror("Invalid", "Duration must be a positive integer.", parent=self.root); return
        self.result = {
            "session_id": sid, "student_name": name,
            "exam_duration_minutes": dur,
            "session_start": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        }
        self.root.destroy()

    def _cancel(self):
        self.root.destroy()


# ─────────────────────────────────────────────
# Final Report Window
# ─────────────────────────────────────────────
class FinalReportWindow:
    def __init__(self, session_info, summary, report_path, duration_seconds):
        self.root = tk.Tk()
        self.root.title("Session Report")
        self.root.configure(bg=TK_BG)
        self.root.resizable(False, False)
        w, h = 580, 660
        sw, sh = self.root.winfo_screenwidth(), self.root.winfo_screenheight()
        self.root.geometry(f"{w}x{h}+{(sw-w)//2}+{(sh-h)//2}")
        self._build(session_info, summary, report_path, duration_seconds)
        self.root.mainloop()

    def _row(self, parent, label, value, vc=TK_TEXT):
        f = tk.Frame(parent, bg=TK_PANEL)
        f.pack(fill="x", pady=1)
        tk.Label(f, text=label, bg=TK_PANEL, fg=TK_SUBTEXT,
                 font=FONT_MONO, width=28, anchor="w").pack(side="left", padx=14, pady=7)
        tk.Label(f, text=str(value), bg=TK_PANEL, fg=vc,
                 font=FONT_BOLD, anchor="e").pack(side="right", padx=14)

    def _section(self, parent, title):
        tk.Label(parent, text=title, bg=TK_BG, fg=TK_ACCENT,
                 font=("Courier New", 10, "bold")).pack(anchor="w", pady=(16, 3), padx=2)
        tk.Frame(parent, bg=TK_ACCENT, height=1).pack(fill="x", pady=(0, 5))
        f = tk.Frame(parent, bg=TK_PANEL)
        f.pack(fill="x")
        return f

    def _build(self, si, summary, report_path, dur):
        risk = summary.get("risk_level", "LOW")
        rc   = {"LOW": TK_OK, "MEDIUM": TK_MID, "HIGH": TK_WARN, "CRITICAL": "#b71c1c"}.get(risk, TK_TEXT)

        tk.Frame(self.root, bg=TK_ACCENT, height=4).pack(fill="x")
        tk.Label(self.root, text="SESSION COMPLETE",
                 bg=TK_BG, fg=TK_ACCENT,
                 font=("Courier New", 20, "bold")).pack(pady=(22, 2))
        tk.Label(self.root, text=datetime.now().strftime("%Y-%m-%d  %H:%M:%S"),
                 bg=TK_BG, fg=TK_SUBTEXT, font=FONT_MONO).pack()

        # Scrollable canvas area
        canvas_frame = tk.Frame(self.root, bg=TK_BG)
        canvas_frame.pack(fill="both", expand=True, padx=0, pady=4)

        canvas = tk.Canvas(canvas_frame, bg=TK_BG, highlightthickness=0)
        scrollbar = tk.Scrollbar(canvas_frame, orient="vertical", command=canvas.yview)
        canvas.configure(yscrollcommand=scrollbar.set)
        scrollbar.pack(side="right", fill="y")
        canvas.pack(side="left", fill="both", expand=True)

        c = tk.Frame(canvas, bg=TK_BG)
        canvas_window = canvas.create_window((0, 0), window=c, anchor="nw")

        def on_resize(event):
            canvas.itemconfig(canvas_window, width=event.width)
        canvas.bind("<Configure>", on_resize)

        def on_frame_configure(event):
            canvas.configure(scrollregion=canvas.bbox("all"))
        c.bind("<Configure>", on_frame_configure)

        # Mousewheel scrolling
        canvas.bind_all("<MouseWheel>", lambda e: canvas.yview_scroll(-1*(e.delta//120), "units"))

        inner = tk.Frame(c, bg=TK_BG)
        inner.pack(fill="x", padx=28, pady=4)

        s = self._section(inner, "STUDENT INFO")
        self._row(s, "Student ID",      si.get("session_id", "—"))
        self._row(s, "Student Name",    si.get("student_name", "—"))
        self._row(s, "Session Start",   si.get("session_start", "—"))
        m, sec = divmod(int(dur), 60)
        self._row(s, "Session Duration", f"{m}m {sec}s")

        r = self._section(inner, "RISK ASSESSMENT")
        self._row(r, "Suspicion Score", f"{summary.get('suspicion_score', 0):.1f} / 100")
        self._row(r, "Risk Level",      risk, vc=rc)
        wc = summary.get("total_warnings", 0)
        self._row(r, "Total Warnings",  wc, vc=TK_WARN if wc > 0 else TK_OK)

        e = self._section(inner, "WARNING BREAKDOWN")
        labels = {
            "EYE_LEFT":       "Prolonged gaze left",
            "EYE_RIGHT":      "Prolonged gaze right",
            "NO_FACE":        "Face not detected",
            "MULTIPLE_FACES": "Multiple faces",
        }
        for key, lbl in labels.items():
            cnt = summary.get("event_summary", {}).get(key, 0)
            self._row(e, lbl, cnt, vc=TK_WARN if cnt > 0 else TK_SUBTEXT)

        tk.Label(inner, text=f"Report saved: {report_path}", bg=TK_BG, fg=TK_SUBTEXT,
                 font=("Courier New", 8), wraplength=480, justify="left").pack(anchor="w", pady=(12, 8))

        tk.Button(self.root, text="CLOSE",
                  bg=TK_WARN, fg="white", font=FONT_BOLD,
                  relief="flat", cursor="hand2", bd=0,
                  activebackground="#7f0000",
                  command=self.root.destroy).pack(pady=14, ipadx=28, ipady=8)


# ─────────────────────────────────────────────
# Main Proctor System
# ─────────────────────────────────────────────
class SmartExamProctor:
    def __init__(self):
        # Stage 1 — Traditional CV (PRIMARY)
        self.trad_detector      = TraditionalCVDetector()

        # Stage 2 — MediaPipe FaceMesh (VERIFIER)
        self.face_mesh_detector = FaceMeshDetector(max_faces=4)

        # Stage 3 — Pose & gaze
        self.pose_estimator     = HeadPoseEstimator()
        self.eye_gaze_estimator = EyeGazeEstimator()

        # Stage 4 — Behaviour & reporting
        self.behavior_tracker   = BehaviorTracker()
        self.report_logger      = ReportLogger()

        self.session_info    = None
        self.running         = False
        self.reset_requested = False
        self._flash_text     = ""
        self._flash_until    = 0.0

        # CamShift reinit cooldown
        self._camshift_init_frame = 0
        self._frame_count         = 0

    # ── Entry ────────────────────────────────
    def run(self):
        dialog = SessionSetupDialog()
        if dialog.result is None:
            print("Session cancelled.")
            return
        self.session_info = dialog.result
        print(f"\nSession started — {self.session_info['student_name']} ({self.session_info['session_id']})")
        self._run_session()

    # ── Camera loop ──────────────────────────
    def _run_session(self):
        cap = cv2.VideoCapture(0)
        if not cap.isOpened():
            print("Error: Cannot open webcam.")
            return

        self.running  = True
        start_time    = time.time()
        exam_duration = self.session_info["exam_duration_minutes"] * 60

        while self.running:
            ret, frame = cap.read()
            if not ret:
                print("Error: Cannot read frame.")
                break

            frame            = cv2.flip(frame, 1)
            self._frame_count += 1
            elapsed           = time.time() - start_time
            remaining         = max(0.0, exam_duration - elapsed)
            grace_remaining   = max(0.0, GRACE_PERIOD - elapsed)
            in_grace          = elapsed < GRACE_PERIOD

            # ── STAGE 1: Traditional CV — primary detection ──────────
            haar_boxes = self.trad_detector.detect_faces_haar(frame)
            haar_count = len(haar_boxes)

            # CamShift: reinitialise when Haar finds a face, then track
            cam_rot_rect = None
            if haar_count > 0:
                # Reinit CamShift every 90 frames or when just acquired
                if (not self.trad_detector.camshift_ready or
                        self._frame_count - self._camshift_init_frame > 90):
                    self.trad_detector.init_camshift(frame, haar_boxes[0])
                    self._camshift_init_frame = self._frame_count
                cam_rot_rect, _ = self.trad_detector.track_camshift(frame)
            else:
                self.trad_detector.reset_tracking()

            # Contour eye analysis on largest Haar face
            eye_contour_rects = []
            if haar_count > 0:
                eye_contour_rects = self.trad_detector.detect_eyes_contour(frame, haar_boxes[0])

            # ── STAGE 2: MediaPipe — verify & refine ────────────────
            mp_verified_count, primary_landmarks = \
                self.face_mesh_detector.verify_and_refine(frame, haar_boxes)

            # Decision: trust MediaPipe for face count (it's far more accurate).
            # Haar is used as the primary trigger but MP is the authority on count.
            # Only raise MULTIPLE_FACES if MediaPipe also sees more than one.
            face_count    = mp_verified_count
            face_detected = primary_landmarks is not None

            # ── STAGE 3: Pose & gaze ────────────────────────────────
            pose_data = None
            gaze_data = None
            if face_detected:
                pose_data = self.pose_estimator.estimate_pose(frame, primary_landmarks)
                gaze_data = self.eye_gaze_estimator.estimate_gaze(primary_landmarks)
                # pitch is already normalised in HeadPoseEstimator (-90..+90)

            # ── STAGE 4: Behaviour tracking ──────────────────────────
            # Only report NO_FACE if MediaPipe also cannot find the face
            # This prevents Haar false negatives from flooding warnings
            effective_face_detected = face_detected  # MediaPipe result is authoritative

            warning_event = None
            if not in_grace:
                warning_event = self.behavior_tracker.update(
                    pose_data, effective_face_detected, gaze_data, face_count=face_count
                )
                if warning_event is not None:
                    self.report_logger.log_event(warning_event)
                    self._flash_text  = warning_event["type"].replace("_", " ")
                    self._flash_until = time.time() + 2.5
                    reason = self.behavior_tracker.consume_screenshot_flag()
                    if reason:
                        self.report_logger.save_screenshot(
                            frame, self.session_info["session_id"],
                            warning_event["warning_number"], reason
                        )

            # ── Draw ─────────────────────────────────────────────────
            self._draw_ui(
                frame, pose_data, gaze_data, face_detected, face_count,
                elapsed, remaining, grace_remaining,
                haar_boxes, cam_rot_rect, eye_contour_rects
            )

            key = cv2.waitKey(1) & 0xFF
            if key == ord("q"):
                self.running = False
            elif key == ord("r"):
                self.reset_requested = True
                self.running = False

            if remaining <= 0:
                self.running = False

        cap.release()
        cv2.destroyAllWindows()
        self._end_session(time.time() - start_time)

        if self.reset_requested:
            self.reset_requested    = False
            self.behavior_tracker   = BehaviorTracker()
            self.report_logger      = ReportLogger()
            self._flash_text        = ""
            self._flash_until       = 0.0
            self._frame_count       = 0
            self.run()

    # ── End session ──────────────────────────
    def _end_session(self, duration_seconds):
        summary     = self.behavior_tracker.get_summary()
        report_path = self.report_logger.save_report(summary, session_info=self.session_info)
        print(f"\nSession ended. Warnings: {summary['total_warnings']}  "
              f"Suspicion: {summary['suspicion_score']}/100 ({summary['risk_level']})")
        FinalReportWindow(self.session_info, summary, report_path, duration_seconds)

    # ── Draw UI ──────────────────────────────
    def _draw_ui(self, frame, pose_data, gaze_data, face_detected, face_count,
                 elapsed, remaining, grace_remaining,
                 haar_boxes, cam_rot_rect, eye_contour_rects):

        fh, fw = frame.shape[:2]
        now    = time.time()

        # ── Traditional CV overlays (drawn first, behind panels) ────
        # Haar boxes (cyan)
        for box in haar_boxes:
            self.trad_detector.draw_haar_box(frame, box, color=CV_HAAR, label="HAAR")

        # CamShift ellipse (green)
        self.trad_detector.draw_camshift(frame, cam_rot_rect, color=CV_CAM)

        # Contour eye boxes (amber)
        self.trad_detector.draw_eye_contours(frame, eye_contour_rects, color=CV_EYE)

        # MediaPipe pose line (blue) — drawn on top
        if pose_data is not None:
            self.pose_estimator.draw_pose_line(frame, pose_data)

        # ── TOP BAR ──────────────────────────
        _draw_panel(frame, 0, 0, fw, 54, alpha=0.88)

        em, es = divmod(int(elapsed), 60)
        _text(frame, "ELAPSED", 14, 17, CV_SUBTEXT, 0.40)
        _text(frame, f"{em:02d}:{es:02d}", 14, 44, CV_ACCENT, 0.80, 2)

        rm, rs  = divmod(int(remaining), 60)
        rem_col = CV_WARN if remaining < 300 else CV_TEXT
        _text(frame, "REMAINING", fw // 2 - 56, 17, CV_SUBTEXT, 0.40)
        _text(frame, f"{rm:02d}:{rs:02d}", fw // 2 - 44, 44, rem_col, 0.80, 2)

        # Strip non-ASCII chars — OpenCV putText only supports ASCII
        sname = "".join(c for c in self.session_info.get("student_name", "") if ord(c) < 128).upper()
        sid   = self.session_info.get("session_id", "")
        _text(frame, sname[:18], fw - 235, 22, CV_TEXT,   0.52, 1)
        _text(frame, f"ID: {sid}", fw - 235, 42, CV_ACCENT, 0.52, 1)

        # ── LEFT PANEL ───────────────────────
        px, py, pw = 10, 64, 224
        ph = 260
        _draw_panel(frame, px, py, pw, ph, alpha=0.82)
        y = py + 22

        if grace_remaining > 0:
            _badge(frame, "GRACE PERIOD", px + 10, y, CV_MID)
            y += 24
            _text(frame, f"Monitoring in  {int(grace_remaining)}s",
                  px + 10, y, CV_SUBTEXT, 0.44)
            y += 18
            bar_x, bar_y, bar_w, bar_h = px + 10, y, pw - 24, 8
            cv2.rectangle(frame, (bar_x, bar_y), (bar_x + bar_w, bar_y + bar_h), (40, 30, 20), -1)
            filled = int(bar_w * (grace_remaining / GRACE_PERIOD))
            cv2.rectangle(frame, (bar_x, bar_y), (bar_x + filled, bar_y + bar_h), CV_MID, -1)
            y += bar_h + 16
        else:
            wc         = self.behavior_tracker.warning_count
            warn_color = CV_WARN if wc > 0 else CV_OK
            _text(frame, "WARNINGS", px + 10, y, CV_SUBTEXT, 0.40)
            y += 18
            _text(frame, str(wc), px + 10, y, warn_color, 0.95, 2)
            y += 30

            score     = self.behavior_tracker.suspicion_score
            risk      = self.behavior_tracker.get_risk_level()
            bar_x, bar_y, bar_w, bar_h = px + 10, y, pw - 24, 10
            cv2.rectangle(frame, (bar_x, bar_y), (bar_x + bar_w, bar_y + bar_h), (40, 30, 20), -1)
            filled    = int(bar_w * score / 100)
            bar_color = CV_OK if score < 20 else CV_MID if score < 50 else CV_WARN
            if filled > 0:
                cv2.rectangle(frame, (bar_x, bar_y), (bar_x + filled, bar_y + bar_h), bar_color, -1)
            y += bar_h + 6
            _text(frame, f"SUSPICION  {score:.0f}%", px + 10, y, CV_SUBTEXT, 0.40)
            y += 18
            _badge(frame, risk, px + 10, y + 6, bar_color)
            y += 26

        cv2.line(frame, (px + 8, y), (px + pw - 12, y), CV_DIVIDER, 1)
        y += 14

        # Face status — show what each stage found
        haar_str = f"HAAR: {len(haar_boxes)} face{'s' if len(haar_boxes) != 1 else ''}"
        if len(haar_boxes) == 1:
            haar_col = CV_OK       # exactly one face — good
        elif len(haar_boxes) == 0:
            haar_col = CV_SUBTEXT  # no face — grey, MediaPipe may still see it
        else:
            haar_col = CV_WARN     # multiple faces — suspicious
        _text(frame, haar_str, px + 10, y, haar_col, 0.42)
        y += 18

        mp_str = f"MP VERIFY: {'OK' if face_detected else 'NO FACE'}"
        mp_col = CV_OK if face_detected else CV_WARN
        _text(frame, mp_str, px + 10, y, mp_col, 0.42)
        y += 18

        if face_count > 1:
            _text(frame, f"MULTIPLE FACES: {face_count} !", px + 10, y, CV_WARN, 0.44, 2)
            y += 18

        if pose_data is not None:
            yaw   = pose_data["yaw"]
            pitch = pose_data["pitch"]   # normalised -90..+90
            yc = CV_WARN if abs(yaw) > 35 else CV_TEXT
            pc = CV_WARN if pitch > 25 or pitch < -20 else CV_TEXT
            _text(frame, f"YAW    {yaw:+.1f}", px + 10, y, yc, 0.44)
            y += 18
            _text(frame, f"PITCH  {pitch:+.1f}", px + 10, y, pc, 0.44)
            y += 18

        if gaze_data is not None:
            gaze = gaze_data["gaze"]
            # Show current gaze direction — warns only after 4.5s sustained
            gc = CV_MID if gaze != "CENTER" else CV_SUBTEXT
            _text(frame, f"GAZE   {gaze}", px + 10, y, gc, 0.44)

        # ── LEGEND (bottom-left, above bottom bar) ───────────────────
        ly = fh - 46
        _text(frame, "CV LAYERS:", px + 10, ly, CV_SUBTEXT, 0.38)
        ly += 14
        _text(frame, "HAAR box", px + 10, ly, CV_HAAR,  0.38)
        _text(frame, "CamShift", px + 80, ly, CV_CAM,   0.38)
        _text(frame, "Eye contour", px + 148, ly, CV_EYE, 0.38)

        # ── WARNING FLASH ─────────────────────
        if now < self._flash_until:
            fade = min(1.0, (self._flash_until - now) / 0.6)
            ov   = frame.copy()
            cv2.rectangle(ov, (0, 0), (fw, fh), (0, 0, 160), -1)
            cv2.addWeighted(ov, 0.20 * fade, frame, 1 - 0.20 * fade, 0, frame)
            msg = f"WARNING  {self._flash_text}"
            (tw, th), _ = cv2.getTextSize(msg, FONT, 0.9, 2)
            bx = (fw - tw) // 2 - 16
            by = fh // 2 - th - 16
            cv2.rectangle(frame, (bx, by), (bx + tw + 32, by + th + 32), CV_WARN, -1)
            cv2.putText(frame, msg, (bx + 16, by + th + 10),
                        FONT, 0.9, CV_WHITE, 2, cv2.LINE_AA)

        # ── BOTTOM BAR ───────────────────────
        _draw_panel(frame, 0, fh - 28, fw, 28, alpha=0.88)
        _text(frame, "[Q] End Session", 14, fh - 9, CV_SUBTEXT, 0.44)
        _text(frame, "[R] Reset Session", fw // 2 - 65, fh - 9, CV_SUBTEXT, 0.44)

        cv2.imshow("Smart Exam Proctor", frame)
