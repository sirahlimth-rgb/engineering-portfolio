# Research paper subject classification

This coursework project assigns one or more subject areas to a research paper. The workflow turns raw Scopus records into a training table, studies how often subject labels appear, then fine-tunes DeBERTa-v3-small for multi-label classification. A Streamlit interface presents predictions and interactive charts.

## Explore the project

| File | What to look at |
| --- | --- |
| [Original coursework notebook](ScopusProject.ipynb) | Raw JSON parsing, data cleaning, subject frequency analysis, DeBERTa training and evaluation across 85 subject areas. The code and notes are preserved, with saved cell outputs cleared. |
| [Streamlit source](streamlit_app_graph.py) | Top-ranked or threshold-based predictions, subject frequencies and co-occurring labels. |
| [Runnable demo notebook](subject_classification.ipynb) | A smaller TF-IDF and logistic regression example with 36 synthetic training papers and nine held-out examples. See the [sample data](example_papers.csv). |
| [Model configuration](SCOPUS_85_CLASSES/) | Architecture and tokenizer settings from the original export. The full app also needs the trained weights and tokenizer vocabulary. |

## Subject area analysis

The first figure shows the most frequent subjects and how unevenly papers are distributed across labels.

![Bar chart of the 20 most frequent subject areas and histogram of papers per subject](subject_areas_analysis.png)

See the [distribution and cumulative coverage charts](subject_distribution.png) for the long tail. The cumulative curve adds subject-label counts. Papers with multiple labels contribute more than one count.

## Run locally

For the demo, install `jupyterlab pandas numpy scikit-learn`, start `jupyter lab` from this folder and run `subject_classification.ipynb` in order.

For the full Streamlit app, place an authorized copy of `scopus_2018_2023_AUTHORS_PARSED.csv` and the complete trained `SCOPUS_85_CLASSES/` checkpoint in this folder. Then run the following commands.

```sh
python -m pip install streamlit torch numpy pandas transformers plotly sentencepiece
python -m streamlit run streamlit_app_graph.py
```

The original coursework notebook expects the source records under `ScopusData2018-2023/` for the parsing step, or the parsed CSV for the later steps. The raw records, CSV, Parquet export and binary training files are separate from the public portfolio.
