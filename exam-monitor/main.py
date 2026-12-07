import sys

REQUIRED_MAJOR = 3
REQUIRED_MINOR = 12

def check_python_version():
    current = sys.version_info[:2]
    if current != (REQUIRED_MAJOR, REQUIRED_MINOR):
        print(
            f"Please run this project with Python {REQUIRED_MAJOR}.{REQUIRED_MINOR}. "
            f"Current version: {sys.version.split()[0]}"
        )
        sys.exit(1)

def check_dependencies():
    missing = []
    try:
        import cv2  # noqa: F401
    except Exception:
        missing.append("opencv-python")

    try:
        import mediapipe as mp  # noqa: F401
        if not hasattr(mp, "solutions"):
            print("Installed mediapipe version is incompatible with this project.")
            print("Please install the version from requirements.txt.")
            sys.exit(1)
    except Exception:
        missing.append("mediapipe==0.10.21")

    try:
        import numpy  # noqa: F401
    except Exception:
        missing.append("numpy<2")

    if missing:
        print("Missing or broken dependencies:")
        for item in missing:
            print("-", item)
        print("Install them with:")
        print("pip install -r requirements.txt")
        sys.exit(1)

check_python_version()
check_dependencies()

from src.core.proctor_system import SmartExamProctor

def main():
    system = SmartExamProctor()
    system.run()

if __name__ == "__main__":
    main()
