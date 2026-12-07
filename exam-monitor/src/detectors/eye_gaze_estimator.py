"""
eye_gaze_estimator.py
──────────────────────
Estimates horizontal eye gaze direction using iris landmark positions.

Uses MediaPipe's refined iris landmarks (indices 468-477) which are only
available when refine_landmarks=True is set in FaceMeshDetector.

Method:
  For each eye, compute the ratio of (iris_x - eye_left_bound) / eye_width.
  A ratio near 0 means iris is far left → looking LEFT.
  A ratio near 1 means iris is far right → looking RIGHT.
  Average both eyes to reduce noise.
"""


class EyeGazeEstimator:
    def __init__(self):
        # Landmark indices for eye corners
        self.left_eye_outer  = 33
        self.left_eye_inner  = 133
        self.right_eye_inner = 362
        self.right_eye_outer = 263

        # Iris centre + surrounding points (MediaPipe refined landmarks)
        self.left_iris_ids  = [468, 469, 470, 471, 472]
        self.right_iris_ids = [473, 474, 475, 476, 477]

        # Ratio thresholds — tuned empirically
        self.look_left_threshold  = 0.35
        self.look_right_threshold = 0.65

    def estimate_gaze(self, landmarks):
        """
        Returns a dict with gaze direction and raw ratios, or None if
        landmarks are missing or iris points are unavailable.
        """
        if landmarks is None or len(landmarks) < 478:
            return None

        left_ratio  = self._get_eye_ratio(
            landmarks, self.left_eye_outer, self.left_eye_inner, self.left_iris_ids
        )
        right_ratio = self._get_eye_ratio(
            landmarks, self.right_eye_inner, self.right_eye_outer, self.right_iris_ids
        )

        if left_ratio is None or right_ratio is None:
            return None

        avg_ratio = (left_ratio + right_ratio) / 2.0

        if avg_ratio <= self.look_left_threshold:
            gaze = "LEFT"
        elif avg_ratio >= self.look_right_threshold:
            gaze = "RIGHT"
        else:
            gaze = "CENTER"

        return {
            "gaze":        gaze,
            "left_ratio":  left_ratio,
            "right_ratio": right_ratio,
            "avg_ratio":   avg_ratio,
        }

    def _get_eye_ratio(self, landmarks, outer_id, inner_id, iris_ids):
        """
        Compute normalised iris position within the eye width.
        Returns a float in [0, 1], or None if eye width is zero.
        """
        outer_x = landmarks[outer_id][0]
        inner_x = landmarks[inner_id][0]

        eye_width = abs(inner_x - outer_x)
        if eye_width == 0:
            return None

        # Average x position of the 5 iris landmarks
        iris_x     = sum(landmarks[idx][0] for idx in iris_ids) / len(iris_ids)
        left_bound = min(outer_x, inner_x)
        return (iris_x - left_bound) / eye_width
