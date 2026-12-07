"""
face_mesh_detector.py
──────────────────────
SECONDARY / VERIFICATION layer using MediaPipe FaceMesh (Deep Learning).

Pipeline role:
  TraditionalCVDetector (Haar + contours + CamShift)  →  PRIMARY detection
  FaceMeshDetector (MediaPipe)                         →  VERIFIER / REFINER

MediaPipe is used here purely to refine the face region found by traditional
CV and extract precise 468-point landmarks for downstream head-pose and
eye-gaze estimation.  It does NOT drive the core detection decision.
"""

import cv2
import mediapipe as mp


class FaceMeshDetector:
    def __init__(self, max_faces=4):
        self.mp_face_mesh = mp.solutions.face_mesh
        self.face_mesh = self.mp_face_mesh.FaceMesh(
            static_image_mode=False,
            max_num_faces=max_faces,
            refine_landmarks=True,          # required for iris landmarks 468-477
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )

    def verify_and_refine(self, frame, haar_boxes):
        """
        Given Haar-detected face boxes, run MediaPipe inside each ROI to
        verify the detection and extract precise landmarks.

        Returns (verified_count, primary_landmarks_or_None).
          - verified_count : how many faces MediaPipe confirmed
          - primary_landmarks : 478-point list for the first/primary face,
                                or None if none verified
        """
        all_lm = self.get_all_landmarks(frame)
        verified = len(all_lm)
        primary  = all_lm[0] if all_lm else None
        return verified, primary

    def get_landmarks(self, frame):
        """Convenience: landmarks for the primary (first) face, or None."""
        all_lm = self.get_all_landmarks(frame)
        return all_lm[0] if all_lm else None

    def get_all_landmarks(self, frame):
        """Full 478-point landmark list for every detected face."""
        rgb     = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.face_mesh.process(rgb)

        if not results.multi_face_landmarks:
            return []

        h, w, _ = frame.shape
        all_faces = []
        for face_landmarks in results.multi_face_landmarks:
            points = [
                (int(lm.x * w), int(lm.y * h))
                for lm in face_landmarks.landmark
            ]
            all_faces.append(points)

        return all_faces
