# Smart Exam Monitor

A Python desktop prototype for reviewing events during a webcam-based exam session. OpenCV processes each frame, MediaPipe locates facial landmarks, and the tracker checks for prolonged sideways gaze, missing faces and multiple faces. A reviewer can inspect time-stamped events after a session. These signals require human interpretation.

## Run locally

Use Python 3.12 with Tkinter, a webcam and camera permission. From this folder on macOS or Linux, run:

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python main.py
```

On Windows, use `py -3.12 -m venv .venv` and activate with `.venv\Scripts\activate`. Enter a made-up ID and name to try a session. Press **Q** to finish. The app saves its JSON log and warning screenshots locally in the ignored `reports/` folder.

## Read the code

- [Head pose estimator](src/detectors/head_pose_estimator.py) uses six landmarks and smooths the estimated angles over five frames.
- [Behavior tracker](src/tracking/behavior_tracker.py) tracks how long conditions persist and emits warning events.
- [Report logger](src/utils/report_logger.py) records the event timeline and associated screenshots.
