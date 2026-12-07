"""
traditional_cv_detector.py
───────────────────────────
PRIMARY detection layer using classical Computer Vision techniques:

  1. Gaussian blur + grayscale preprocessing
  2. Histogram equalisation for lighting normalisation
  3. Haar Cascade face detection
  4. Contour detection on the eye region (thresholding pipeline)
  5. CamShift head-region tracking between frames

MediaPipe (FaceMeshDetector) acts only as a VERIFIER / REFINER on top of
what this module finds first.
"""

import cv2
import numpy as np


class TraditionalCVDetector:
    def __init__(self):
        # ── Haar Cascade ────────────────────────────────────────────
        # Load the frontal-face cascade bundled with OpenCV
        cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        self.face_cascade = cv2.CascadeClassifier(cascade_path)

        # ── CamShift state ─────────────────────────────────────────
        self.track_window   = None   # (x, y, w, h) of tracked region
        self.roi_hist       = None   # hue histogram of the face ROI
        self.camshift_ready = False

        # Termination criteria for CamShift
        self.term_crit = (
            cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT,
            10,   # max iterations
            1     # epsilon
        )

    # ════════════════════════════════════════════════════════════════
    # Public API
    # ════════════════════════════════════════════════════════════════

    def preprocess(self, frame):
        """
        Step 1 – Image preprocessing pipeline (traditional CV).
        Returns a grayscale, equalised, blurred image ready for detection.
        """
        gray      = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        equalised = cv2.equalizeHist(gray)          # normalise lighting
        blurred   = cv2.GaussianBlur(equalised, (5, 5), 0)  # reduce noise
        return blurred

    def detect_faces_haar(self, frame):
        """
        Step 2 – Haar Cascade face detection (primary detector).
        Returns a list of (x, y, w, h) bounding boxes.
        """
        processed = self.preprocess(frame)
        h, w = frame.shape[:2]
        min_face = max(80, w // 6)   # at least 1/6 of frame width
        faces = self.face_cascade.detectMultiScale(
            processed,
            scaleFactor=1.1,
            minNeighbors=6,
            minSize=(min_face, min_face),
            flags=cv2.CASCADE_SCALE_IMAGE
        )
        # Keep only the largest face box to avoid sub-region false positives
        if len(faces) > 1:
            faces = sorted(faces, key=lambda f: f[2] * f[3], reverse=True)[:1]
        if len(faces) == 0:
            return []
        return list(faces)

    def detect_eyes_contour(self, frame, face_box):
        """
        Step 3 – Eye region analysis via thresholding + contour detection.
        Works inside the upper half of the detected face bounding box.
        Returns a list of eye contour bounding rects found.
        """
        x, y, w, h = face_box
        # Focus on upper 55 % of face (where eyes live)
        eye_region = frame[y: y + int(h * 0.55), x: x + w]

        gray    = cv2.cvtColor(eye_region, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (7, 7), 0)

        # Adaptive threshold to handle varied lighting
        thresh = cv2.adaptiveThreshold(
            blurred, 255,
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY_INV,
            11, 4
        )

        # Find contours in the thresholded eye strip
        contours, _ = cv2.findContours(
            thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )

        eye_rects = []
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area < 80 or area > 2000:   # filter by plausible eye area
                continue
            ex, ey, ew, eh = cv2.boundingRect(cnt)
            aspect = ew / max(eh, 1)
            if 1.2 < aspect < 5.0:         # eyes are wider than tall
                # Translate back to full-frame coordinates
                eye_rects.append((x + ex, y + ey, ew, eh))

        return eye_rects

    def init_camshift(self, frame, face_box):
        """
        Step 4a – Initialise CamShift tracker on the detected face ROI.
        Call this once when a new face is confirmed.
        """
        x, y, w, h = face_box
        roi = frame[y:y+h, x:x+w]

        hsv_roi = cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)

        # Mask out very dark and very bright pixels (shadows / highlights)
        mask = cv2.inRange(hsv_roi,
                           np.array((0, 40, 40)),
                           np.array((180, 255, 255)))

        # Build hue histogram of the face skin region
        roi_hist = cv2.calcHist([hsv_roi], [0], mask, [180], [0, 180])
        cv2.normalize(roi_hist, roi_hist, 0, 255, cv2.NORM_MINMAX)

        self.roi_hist       = roi_hist
        self.track_window   = (x, y, w, h)
        self.camshift_ready = True

    def track_camshift(self, frame):
        """
        Step 4b – Run one CamShift iteration to follow the head region.
        Returns the rotated rect and updated axis-aligned bounding box,
        or (None, None) if tracking is not initialised.
        """
        if not self.camshift_ready or self.roi_hist is None:
            return None, None

        hsv      = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        dst      = cv2.calcBackProject([hsv], [0], self.roi_hist, [0, 180], 1)
        ret, self.track_window = cv2.CamShift(dst, self.track_window, self.term_crit)

        # ret is a RotatedRect; derive axis-aligned box
        pts    = cv2.boxPoints(ret)
        pts    = np.int32(pts)
        x_vals = pts[:, 0]
        y_vals = pts[:, 1]
        bx     = int(max(0, x_vals.min()))
        by     = int(max(0, y_vals.min()))
        bw     = int(x_vals.max() - bx)
        bh     = int(y_vals.max() - by)

        return ret, (bx, by, bw, bh)

    def reset_tracking(self):
        """Reset CamShift state (call when face is lost)."""
        self.track_window   = None
        self.roi_hist       = None
        self.camshift_ready = False

    # ════════════════════════════════════════════════════════════════
    # Drawing helpers  (used by proctor_system for visualisation)
    # ════════════════════════════════════════════════════════════════

    def draw_haar_box(self, frame, face_box, color=(255, 200, 0), label="HAAR"):
        """Draw Haar detection bounding box."""
        x, y, w, h = face_box
        cv2.rectangle(frame, (x, y), (x+w, y+h), color, 1)
        cv2.putText(frame, label, (x, y - 6),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, color, 1, cv2.LINE_AA)

    def draw_eye_contours(self, frame, eye_rects, color=(0, 200, 255)):
        """Draw contour-detected eye bounding boxes."""
        for (ex, ey, ew, eh) in eye_rects:
            cv2.rectangle(frame, (ex, ey), (ex+ew, ey+eh), color, 1)

    def draw_camshift(self, frame, rot_rect, color=(0, 255, 180)):
        """Draw the CamShift rotated tracking ellipse."""
        if rot_rect is not None:
            pts = cv2.boxPoints(rot_rect)
            pts = np.int32(pts)
            cv2.polylines(frame, [pts], True, color, 1)
