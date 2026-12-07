import os
import json
import cv2
from datetime import datetime


class ReportLogger:
    def __init__(self, folder="reports"):
        self.folder = folder
        self.events = []

        if not os.path.exists(self.folder):
            os.makedirs(self.folder)

    def log_event(self, event):
        readable_time = datetime.fromtimestamp(event["timestamp"]).strftime("%Y-%m-%d %H:%M:%S")
        saved_event = {
            "type": event["type"],
            "timestamp": readable_time,
            "warning_number": event["warning_number"],
            "suspicion_score_at_event": event.get("suspicion_score", 0),
        }
        self.events.append(saved_event)

    def save_screenshot(self, frame, session_id, warning_number, reason):
        """Save a frame as a screenshot tied to a warning."""
        screenshots_dir = os.path.join(self.folder, f"session_{session_id}_screenshots")
        if not os.path.exists(screenshots_dir):
            os.makedirs(screenshots_dir)

        filename = f"warning_{warning_number:03d}_{reason}.jpg"
        path = os.path.join(screenshots_dir, filename)
        cv2.imwrite(path, frame)
        return path

    def save_report(self, summary, session_info=None):
        session_id = session_info.get("session_id", "unknown") if session_info else "unknown"
        filename = f"report_{session_id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
        path = os.path.join(self.folder, filename)

        report_data = {
            "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "session_info": session_info or {},
            "summary": summary,
            "events": self.events,
        }

        with open(path, "w", encoding="utf-8") as f:
            json.dump(report_data, f, indent=4)

        return path
