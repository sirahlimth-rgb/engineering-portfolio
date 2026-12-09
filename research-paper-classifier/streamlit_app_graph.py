# streamlit run streamlit_app_graph.py
import streamlit as st
import torch
import numpy as np
import pandas as pd
import ast
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from collections import Counter
import plotly.express as px
import plotly.graph_objects as go

# Page config
st.set_page_config(
    page_title="Subject Area Predictor",
    page_icon="🎯",
    layout="wide"
)

# Custom CSS - Modern Color Scheme
st.markdown("""
<style>
    /* Main header with gradient text */
    .main-header {
        font-size: 2.8rem;
        font-weight: 800;
        background: linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #ec4899 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        margin-bottom: 0.5rem;
        letter-spacing: -0.02em;
    }
    
    /* Sub header */
    .sub-header {
        font-size: 1.1rem;
        color: #64748b;
        margin-bottom: 2.5rem;
        font-weight: 400;
    }
    
    /* Prediction box */
    .prediction-box {
        background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
        padding: 1.5rem;
        border-radius: 16px;
        color: white;
        margin: 1.5rem 0;
        box-shadow: 0 10px 30px rgba(99, 102, 241, 0.3);
    }
    
    /* Subject tag with modern design */
    .subject-tag {
        display: inline-block;
        background: linear-gradient(135deg, #f0f4ff 0%, #e0e7ff 100%);
        padding: 0.6rem 1.2rem;
        border-radius: 12px;
        margin: 0.4rem;
        font-size: 0.95rem;
        border-left: 4px solid #6366f1;
        color: #1e293b;
        font-weight: 500;
        transition: all 0.3s ease;
        box-shadow: 0 2px 8px rgba(99, 102, 241, 0.15);
    }
    
    /* Confidence badge with gradient */
    .confidence-badge {
        background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        color: white;
        padding: 0.3rem 0.8rem;
        border-radius: 20px;
        font-size: 0.8rem;
        margin-left: 0.6rem;
        font-weight: 600;
        box-shadow: 0 2px 6px rgba(16, 185, 129, 0.3);
    }
    
    /* Text area styling */
    .stTextArea textarea {
        font-size: 1rem;
        border-radius: 12px;
        border: 2px solid #e2e8f0;
        transition: border-color 0.3s ease;
    }
    
    .stTextArea textarea:focus {
        border-color: #6366f1;
        box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
    }
    
    /* Button styling */
    .stButton button {
        background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
        border-radius: 12px;
        font-weight: 600;
        border: none;
        padding: 0.7rem 1.5rem;
        transition: all 0.3s ease;
        box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
    }
    
    .stButton button:hover {
        box-shadow: 0 6px 20px rgba(99, 102, 241, 0.4);
        transform: translateY(-2px);
    }
    
    /* Progress bar */
    .stProgress > div > div {
        background: linear-gradient(90deg, #6366f1 0%, #8b5cf6 50%, #ec4899 100%);
        border-radius: 10px;
    }
    
    /* Success message */
    .element-container:has(.stSuccess) {
        background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
        border-radius: 12px;
        border-left: 4px solid #10b981;
    }
</style>
""", unsafe_allow_html=True)

# Cache model loading
@st.cache_resource
def load_model():
    checkpoint = "./SCOPUS_85_CLASSES"
    tokenizer = AutoTokenizer.from_pretrained(checkpoint)
    model = AutoModelForSequenceClassification.from_pretrained(checkpoint)
    model.eval()
    return tokenizer, model

@st.cache_data
def load_data():
    """Load data from CSV"""
    try:
        df = pd.read_csv("scopus_2018_2023_AUTHORS_PARSED.csv")
        
        # Clean subjects
        def clean_subjects(x):
            if x is None or (isinstance(x, float) and np.isnan(x)):
                return []
            if isinstance(x, str):
                try:
                    x = ast.literal_eval(x)
                except:
                    return []
            if isinstance(x, (list, tuple, np.ndarray)):
                flat = []
                for item in x:
                    if isinstance(item, (list, tuple, np.ndarray)):
                        flat.extend([i for i in item if isinstance(i, str)])
                    elif isinstance(item, str):
                        flat.append(item)
                return flat
            return []
        
        df["subject_areas"] = df["subject_areas"].apply(clean_subjects)
        
        # Filter subjects with >= 200 papers
        all_subjects = []
        for subjects in df["subject_areas"]:
            all_subjects.extend(subjects)
        
        counter = Counter(all_subjects)
        valid_subjects = {subj for subj, count in counter.items() if count >= 200}
        
        df["subject_areas"] = df["subject_areas"].apply(
            lambda x: [s for s in x if s in valid_subjects]
        )
        
        df = df[df["subject_areas"].str.len() > 0].reset_index(drop=True)
        
        # Build text feature
        df["text"] = (
            df["title"].fillna("") + " " + 
            df["abstract"].fillna("") + " " + 
            df["keywords"].fillna("").astype(str) + " " + 
            df["source_title"].fillna("") + " " + 
            df["author_1_name"].fillna("")
        )
        
        # Build class list
        all_labels = set()
        for sublist in df["subject_areas"]:
            all_labels.update([lbl for lbl in sublist if isinstance(lbl, str)])
        
        classes = sorted(all_labels)
        
        return df, classes
        
    except FileNotFoundError:
        st.error("❌ File not found: scopus_2018_2023_AUTHORS_PARSED.csv")
        st.stop()
    except Exception as e:
        st.error(f"❌ Error occurred: {str(e)}")
        st.stop()

def predict_subjects(text, tokenizer, model, classes, method="top_k", k=3, threshold=0.3):
    inputs = tokenizer(
        text, 
        truncation=True, 
        max_length=512, 
        padding=True, 
        return_tensors="pt"
    )
    
    with torch.no_grad():
        outputs = model(**inputs)
        probs = torch.sigmoid(outputs.logits).numpy()[0]
    
    if method == "top_k":
        top_k_idx = np.argsort(probs)[-k:]
        predictions = [(classes[i], float(probs[i])) for i in top_k_idx[::-1]]
    else:
        indices = np.where(probs >= threshold)[0]
        if len(indices) == 0:
            indices = [np.argmax(probs)]
        predictions = [(classes[i], float(probs[i])) for i in indices]
        predictions.sort(key=lambda x: x[1], reverse=True)
    
    return predictions

# Main app
st.markdown('<div class="main-header">🎯 Subject Area Predictor</div>', unsafe_allow_html=True)
st.markdown('<div class="sub-header">Enter paper information and the system will predict related subject areas</div>', unsafe_allow_html=True)

# Load model and classes
with st.spinner("🔄 Loading model and data..."):
    tokenizer, model = load_model()
    df, classes = load_data()

# Tabs
tab1, tab2 = st.tabs(["🔮 Prediction", "📊 Data Visualization"])

# ==================== TAB 1: PREDICTION ====================
with tab1:
    st.success(f"✅ Model ready | {len(classes)} subject areas | {len(df):,} papers")

    st.markdown("### 📝 Input Text")

    examples = {
        "Choose example...": "",
        "Deep Learning & AI": "This paper presents a novel deep learning approach...",
        "Medical Research": "We conducted a randomized controlled trial...",
        "Climate & Environment": "Analysis of global temperature data...",
        "Biochemistry": "We investigated the molecular mechanisms of protein folding...",
        "Economics & Finance": "This study examines the impact of monetary policy..."
    }

    selected_example = st.selectbox("Select example text:", list(examples.keys()))

    text_input = st.text_area(
        "",
        value=examples[selected_example],
        placeholder="Enter an abstract or text to predict...",
        height=200,
        label_visibility="collapsed"
    )

    col_info1, col_info2, col_info3 = st.columns(3)
    with col_info1:
        st.caption(f"📝 Characters: {len(text_input)}")
    with col_info2:
        word_count = len(text_input.split()) if text_input else 0
        st.caption(f"📊 Words: {word_count}")
    with col_info3:
        st.caption(f"🎯 Max: 512 tokens")

    with st.expander("⚙️ Settings", expanded=False):
        col1, col2 = st.columns(2)
        
        with col1:
            method = st.radio(
                "Prediction method",
                ["top_k", "threshold"],
                format_func=lambda x: "Top-K" if x == "top_k" else "Threshold"
            )
        
        with col2:
            if method == "top_k":
                k = st.slider("Top-K count", 1, 10, 3)
                threshold = None
            else:
                threshold = st.slider("Threshold", 0.1, 0.9, 0.3, 0.05)
                k = None

    if st.button("🚀 Predict", type="primary", use_container_width=True):
        if not text_input.strip():
            st.warning("⚠️ Please enter some text before predicting")
        else:
            with st.spinner("🔮 Analyzing..."):
                predictions = predict_subjects(
                    text_input, 
                    tokenizer, 
                    model, 
                    classes, 
                    method=method,
                    k=k if k else 3,
                    threshold=threshold if threshold else 0.3
                )
            
            st.markdown("### 🎯 Prediction Results")
            st.markdown(f"**Found {len(predictions)} subject areas**")
            
            for i, (subject, confidence) in enumerate(predictions, 1):
                conf_percent = confidence * 100
                
                col1, col2 = st.columns([4, 1])
                
                with col1:
                    st.markdown(
                        f'<div class="subject-tag">{i}. {subject}</div>',
                        unsafe_allow_html=True
                    )
                
                with col2:
                    st.markdown(
                        f'<span class="confidence-badge">{conf_percent:.1f}%</span>',
                        unsafe_allow_html=True
                    )
                
                st.progress(confidence)

# ==================== TAB 2: DATA VISUALIZATION ====================
with tab2:
    st.markdown("## 📊 Dataset Overview")
    
    col1, col2, col3, col4 = st.columns(4)
    
    with col1:
        st.metric("📄 Total Papers", f"{len(df):,}")
    
    with col2:
        st.metric("🏷️ Subject Areas", len(classes))
    
    with col3:
        avg_subjects = df["subject_areas"].str.len().mean()
        st.metric("📊 Avg Subjects/Paper", f"{avg_subjects:.2f}")
    
    with col4:
        total_subjects = sum(len(s) for s in df["subject_areas"])
        st.metric("🎯 Total Classifications", f"{total_subjects:,}")
    
    st.markdown("---")
    
    with st.expander("👀 View Sample Data"):
        st.dataframe(
            df[['title', 'abstract', 'keywords', 'source_title', 'author_1_name', 'subject_areas']].head(20),
            use_container_width=True,
            height=400
        )
    
    st.markdown("### 📈 Choose Visualization")
    
    viz_type = st.selectbox(
        "Graph type:",
        [
            "Top Subject Areas (Bar Chart)",
            "Subjects per Paper (Histogram)",
            "Top Publication Sources (Journals)",
            "Text Feature Length",
            "Co-occurring Subjects"
        ]
    )
    
    if viz_type == "Top Subject Areas (Bar Chart)":
        st.markdown("#### 📊 Top Subject Areas Distribution")
        
        top_n = st.slider("Top N Subjects:", 10, 50, 20)
        
        all_subjects = []
        for subjects in df["subject_areas"]:
            all_subjects.extend(subjects)
        
        subject_counts = Counter(all_subjects)
        top_subjects = dict(subject_counts.most_common(top_n))
        
        fig = px.bar(
            x=list(top_subjects.values()),
            y=list(top_subjects.keys()),
            orientation='h',
            title=f'Top {top_n} Subject Areas',
            labels={'x': 'Paper Count', 'y': 'Subject Area'},
            color=list(top_subjects.values()),
            color_continuous_scale='viridis'
        )
        
        fig.update_layout(
            height=max(600, top_n * 20),
            showlegend=False,
            yaxis={'categoryorder':'total ascending'}
        )
        
        st.plotly_chart(fig, use_container_width=True)
        
        st.info(f"💡 Most common subject: **{subject_counts.most_common(1)[0][0]}** ({subject_counts.most_common(1)[0][1]:,} papers)")

    elif viz_type == "Subjects per Paper (Histogram)":
        st.markdown("#### 📊 Distribution of Subjects per Paper")
        
        subjects_count = df["subject_areas"].apply(len)
        
        fig = px.histogram(
            subjects_count,
            nbins=30,
            title='Number of Subject Areas per Paper',
            labels={'value': 'Subjects', 'count': 'Paper Count'},
            color_discrete_sequence=['#6366f1']
        )
        
        fig.add_vline(
            x=subjects_count.mean(),
            line_dash="dash",
            line_color="red",
            annotation_text=f"Mean: {subjects_count.mean():.2f}"
        )
        
        fig.update_layout(height=500)
        st.plotly_chart(fig, use_container_width=True)
        
        col1, col2, col3, col4 = st.columns(4)
        with col1:
            st.metric("Min", int(subjects_count.min()))
        with col2:
            st.metric("Mean", f"{subjects_count.mean():.2f}")
        with col3:
            st.metric("Median", f"{subjects_count.median():.1f}")
        with col4:
            st.metric("Max", int(subjects_count.max()))
    
    elif viz_type == "Top Publication Sources (Journals)":
        st.markdown("#### 📊 Top Publication Sources")
        
        top_n = st.slider("Top N Sources:", 10, 30, 15)
        
        source_counts = df["source_title"].value_counts().head(top_n)
        
        fig = px.bar(
            x=source_counts.values,
            y=source_counts.index,
            orientation='h',
            title=f'Top {top_n} Publication Sources',
            labels={'x': 'Paper Count', 'y': 'Journal'},
            color=source_counts.values,
            color_continuous_scale='plasma'
        )
        
        fig.update_layout(
            height=max(500, top_n * 20),
            showlegend=False,
            yaxis={'categoryorder':'total ascending'}
        )
        
        st.plotly_chart(fig, use_container_width=True)
        
        st.info(f"💡 Total unique sources: **{df['source_title'].nunique():,}**")
    
    elif viz_type == "Text Feature Length":
        st.markdown("#### 📊 Text Feature Length Distribution")
        
        df_temp = df.copy()
        df_temp['title_length'] = df_temp['title'].fillna('').str.len()
        df_temp['abstract_length'] = df_temp['abstract'].fillna('').str.len()
        df_temp['text_length'] = df_temp['text'].str.len()
        df_temp['word_count'] = df_temp['text'].str.split().str.len()
        
        feature = st.selectbox(
            "Choose Feature:",
            ['text_length', 'title_length', 'abstract_length', 'word_count']
        )
        
        fig = px.histogram(
            df_temp[feature],
            nbins=50,
            title=f'Distribution of {feature}',
            labels={'value': feature, 'count': 'Paper Count'},
            color_discrete_sequence=['#8b5cf6']
        )
        
        fig.add_vline(
            x=df_temp[feature].mean(),
            line_dash="dash",
            line_color="red",
            annotation_text=f"Mean: {df_temp[feature].mean():.1f}"
        )
        
        fig.update_layout(height=500)
        st.plotly_chart(fig, use_container_width=True)
        
        col1, col2, col3 = st.columns(3)
        with col1:
            st.metric("Mean", f"{df_temp[feature].mean():.1f}")
        with col2:
            st.metric("Median", f"{df_temp[feature].median():.1f}")
        with col3:
            st.metric("Max", f"{df_temp[feature].max():.0f}")
    
    elif viz_type == "Co-occurring Subjects":
        st.markdown("#### 🔗 Co-occurring Subject Areas")
        
        selected_subject = st.selectbox(
            "Select Subject Area:",
            sorted(classes)
        )
        
        subject_papers = df[df["subject_areas"].apply(lambda x: selected_subject in x)]
        
        col1, col2, col3 = st.columns(3)
        with col1:
            st.metric("📄 Papers", len(subject_papers))
        with col2:
            pct = (len(subject_papers) / len(df)) * 100
            st.metric("📊 Percentage", f"{pct:.2f}%")
        with col3:
            avg_co = subject_papers["subject_areas"].str.len().mean()
            st.metric("🔗 Avg Co-subjects", f"{avg_co:.2f}")
        
        co_subjects = []
        for subjects in subject_papers["subject_areas"]:
            co_subjects.extend([s for s in subjects if s != selected_subject])
        
        if co_subjects:
            co_subject_counts = Counter(co_subjects).most_common(15)
            
            fig = px.bar(
                x=[count for _, count in co_subject_counts],
                y=[subj for subj, _ in co_subject_counts],
                orientation='h',
                title=f'Subjects frequently appearing with \"{selected_subject}\"',
                labels={'x': 'Co-occurrence Count', 'y': 'Subject Area'},
                color=[count for _, count in co_subject_counts],
                color_continuous_scale='teal'
            )
            fig.update_layout(height=500, showlegend=False, yaxis={'categoryorder':'total ascending'})
            st.plotly_chart(fig, use_container_width=True)
        else:
            st.warning("No co-occurring subjects found")

# Footer
st.markdown("---")
st.markdown(
    """
    <div style='text-align: center; color: #666; font-size: 0.9rem;'>
        Model: DeBERTa-v3-small classifier | Dataset: Scopus 2018-2023
    </div>
    """,
    unsafe_allow_html=True
)

