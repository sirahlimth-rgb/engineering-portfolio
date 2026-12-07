"""
head_pose_estimator.py
───────────────────────
Estimates head pose (yaw, pitch, roll) from 6 facial landmarks using
OpenCV's solvePnP + Rodrigues decomposition.

A rolling average filter (window=5 frames) smooths yaw and pitch to
suppress the rapid sign-flipping instability caused by solvePnP pose
ambiguity at near-frontal angles.
"""

import cv2
import numpy as np
from collections import deque


class HeadPoseEstimator:
    def __init__(self, smooth_window=5):
        self.model_points = np.array([
            (0.0,   0.0,   0.0),
            (0.0, -63.6, -12.5),
            (-43.3, 32.7, -26.0),
            ( 43.3, 32.7, -26.0),
            (-28.9, -28.9, -24.1),
            ( 28.9, -28.9, -24.1)
        ], dtype=np.float64)

        self.landmark_ids = {
            "nose_tip":    1,
            "chin":        152,
            "left_eye":    33,
            "right_eye":   263,
            "left_mouth":  61,
            "right_mouth": 291
        }

        # Rolling average buffers
        self._yaw_buf   = deque(maxlen=smooth_window)
        self._pitch_buf = deque(maxlen=smooth_window)

    def estimate_pose(self, frame, landmarks):
        if landmarks is None:
            return None

        image_points = np.array([
            landmarks[self.landmark_ids["nose_tip"]],
            landmarks[self.landmark_ids["chin"]],
            landmarks[self.landmark_ids["left_eye"]],
            landmarks[self.landmark_ids["right_eye"]],
            landmarks[self.landmark_ids["left_mouth"]],
            landmarks[self.landmark_ids["right_mouth"]],
        ], dtype=np.float64)

        h, w, _ = frame.shape
        focal_length  = w
        camera_matrix = np.array([
            [focal_length, 0, w / 2],
            [0, focal_length, h / 2],
            [0, 0, 1]
        ], dtype=np.float64)
        dist_coeffs = np.zeros((4, 1))

        success, rotation_vector, translation_vector = cv2.solvePnP(
            self.model_points,
            image_points,
            camera_matrix,
            dist_coeffs,
            flags=cv2.SOLVEPNP_ITERATIVE
        )

        if not success:
            return None

        rotation_matrix, _ = cv2.Rodrigues(rotation_vector)
        pose_matrix        = cv2.hconcat((rotation_matrix, translation_vector))
        _, _, _, _, _, _, euler_angles = cv2.decomposeProjectionMatrix(pose_matrix)

        raw_pitch = float(euler_angles[0])
        raw_yaw   = float(euler_angles[1])
        raw_roll  = float(euler_angles[2])

        # Normalise pitch
        pitch = raw_pitch % 180
        if pitch > 90:
            pitch = pitch - 180

        # Smooth both values
        self._yaw_buf.append(raw_yaw)
        self._pitch_buf.append(pitch)

        smooth_yaw   = float(np.mean(self._yaw_buf))
        smooth_pitch = float(np.mean(self._pitch_buf))

        return {
            "pitch": smooth_pitch,
            "yaw":   smooth_yaw,
            "roll":  raw_roll,
            "rotation_vector":    rotation_vector,
            "translation_vector": translation_vector,
            "camera_matrix":      camera_matrix,
            "dist_coeffs":        dist_coeffs,
            "nose_point":         tuple(map(int, image_points[0]))
        }

    def draw_pose_line(self, frame, pose_data):
        if pose_data is None:
            return
        nose_end_point2d, _ = cv2.projectPoints(
            np.array([(0.0, 0.0, 100.0)]),
            pose_data["rotation_vector"],
            pose_data["translation_vector"],
            pose_data["camera_matrix"],
            pose_data["dist_coeffs"]
        )
        p1 = pose_data["nose_point"]
        p2 = (int(nose_end_point2d[0][0][0]), int(nose_end_point2d[0][0][1]))
        cv2.line(frame, p1, p2, (255, 0, 0), 2)
