# Sira Limthanakhom | Engineering projects

Software engineering, applied data and UX/UI projects from the Information and Communication Engineering program at Chulalongkorn University. Each folder includes source code or a prototype, with notes on what to explore.

| Project | What to look at |
| --- | --- |
| [Stock Trading Strategy Simulator](trading-app/) | A React Native and Flask application for replaying historical prices, comparing six trading rules and reviewing past simulations. |
| [Java trading engine](trading-engine/) | A separate object-oriented simulator. Follow a trading signal from the strategy factory through a portfolio update to the final report. |
| [Dup Me](dup-me/) | A two-player piano memory game. See how the server keeps turns, timing and scores in sync over a local network. |
| [Smart Exam Monitor](exam-monitor/) | A webcam prototype that estimates head pose and records face and gaze events for human review. |
| [Research paper classification](research-paper-classifier/) | A multi-label text classifier with the original DeBERTa training notebook, a Streamlit interface and a runnable demo using synthetic papers. |
| [Chula Space](chula-space/) | A Figma prototype for finding and saving campus study spaces, with usability findings from three students. |

## Sample runs

**Java trading engine.** With 10,000.00 in starting cash and orders of two shares, the moving-average strategy finished at 9,979.80 on the synthetic DEMO price series from January through March. The final report combines remaining cash and the value of shares still held. [Run this example](trading-engine/README.md#run)

**Research paper classifier.** The notebook trained on 36 synthetic papers and predicted subjects for nine held-out papers. It correctly tagged *Graph search simulation* as Computer Science. For *Distributed computing model*, it predicted Computer Science and missed the second label, Engineering. [Open the notebook](research-paper-classifier/subject_classification.ipynb)
