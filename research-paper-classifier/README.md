# Research paper subject classification

This coursework project assigns subject areas to research papers. A single paper can receive several labels. The project includes a Streamlit interface for exploring predictions and subject frequencies, plus a notebook that demonstrates the workflow on sample data.

## Explore the project

- [Streamlit source](streamlit_app_graph.py) scores text with a fine-tuned DeBERTa-v3-small classifier configured for 85 subject areas. The interface shows the top-ranked labels or those above a chosen score threshold. Plotly charts show subject frequencies and which labels appear together.
- [Runnable notebook](subject_classification.ipynb) uses TF-IDF and one-vs-rest logistic regression to demonstrate multi-label classification. It trains on 36 synthetic papers and evaluates on nine held-out examples. [Sample data](example_papers.csv) is included.

## Subject area analysis

The coursework chart shows which subject areas occur most frequently and how the number of papers varies across subjects.

![Bar chart of the 20 most frequent subject areas and histogram of papers per subject](subject_areas_analysis.png)

## Run locally

For the notebook, install `jupyterlab pandas numpy scikit-learn`, start `jupyter lab` from this folder and run the cells in order.

To run the full Streamlit app, place an authorized copy of `scopus_2018_2023_AUTHORS_PARSED.csv` and the complete trained `SCOPUS_85_CLASSES/` checkpoint, including model weights and tokenizer files, in this folder. Then run:

```sh
python -m pip install streamlit torch numpy pandas transformers plotly sentencepiece
python -m streamlit run streamlit_app_graph.py
```

The public portfolio includes source, aggregate charts and synthetic examples. The original Scopus records and trained checkpoint are separate inputs for the full app.
