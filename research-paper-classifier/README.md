# Research paper subject classification

This excerpt from a Scopus coursework notebook predicts multiple subject areas for each paper. It combines paper metadata, builds TF-IDF features on the training split, fits a one-vs-rest logistic regression classifier and prints a classification report on held-out records.

Open [the notebook](subject_classification.ipynb) to read the workflow. To run it, install `jupyterlab pandas numpy scikit-learn`, start `jupyter lab` in this folder, and run the cells in order. The 45 synthetic records in `example_papers.csv` exercise the pipeline. Results from those examples serve only as a demonstration.

The original Scopus records are excluded. To run the notebook with an authorized dataset, provide `scopus_2018_2023_AUTHORS_PARSED.csv` in this folder, following the columns and list formatting in the sample.
