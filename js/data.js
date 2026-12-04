/* ============================================================
   data.js — single source of truth for all resume content.
   Edit here and the timeline, skills, metrics, RAG agent and
   command palette all update automatically.
   Markup: **bold** is rendered as a highlighted metric.
   ============================================================ */
window.AB = window.AB || {};

AB.profile = {
  name: "Abhilash Kurapati",
  role: "AI/ML Engineer",
  location: "Raritan, NJ",
  email: "abhilash.kurapati1327@gmail.com",
  resume: "Abhilash_Kurapati_AI_ML_Engineer_Resume.pdf",
  links: {
    linkedin: "https://www.linkedin.com/in/kurapati-abhilash/",
    github: "https://github.com/akurapati1",
    hashnode: "https://hashnode.com/@abkurapati"
  },
  roles: [
    "Generative AI & Agentic Systems",
    "Clinical NLP & QLoRA Fine-Tuning",
    "Fraud Detection at Scale",
    "MLOps & LLMOps on AWS · GCP · OCI",
    "RAG, LangGraph & MCP Agents"
  ],
  summary:
    "**AI/ML Engineer** with **4+ years** building production **Machine Learning**, **Generative AI**, and **Agentic AI** systems across pharma, healthcare, and payments. Specialized in **clinical trial analytics**, **fraud detection**, **clinical NLP**, **RAG**, **QLoRA fine-tuning**, and **LangGraph** and **MCP** agents using **Python** and **PyTorch**. Delivers end-to-end pipelines from **Kafka** and **Spark** to **MLOps** and **LLMOps** on **AWS**, **Databricks**, **OCI**, and **Kubernetes**, improving enrollment speed, recall, and turnaround time."
};

/* Headline numbers (count-up animation). `to` is numeric, `dec` decimals. */
AB.metrics = [
  { to: 4,    suffix: "+",  label: "Years shipping production ML",         sub: "pharma · healthcare · payments" },
  { to: 0.86, suffix: "",   label: "F1 — Gemma 3 + QLoRA",                 sub: "oncology criteria → OMOP queries", dec: 2 },
  { to: 2,    suffix: "M+", label: "Daily transactions scored",            sub: "streaming fraud features, 12ms p99" },
  { to: 99.9, suffix: "%",  label: "Availability at 1,200+ TPS",           sub: "XGBoost + Treelite on EKS", dec: 1 },
  { to: 600,  suffix: "K+", label: "Encounters in readmission models",     sub: "FHIR R4 · HL7 v2 · HIPAA" },
  { to: 60,   suffix: "%",  label: "Faster feasibility turnaround",        sub: "5 days → 2 days at J&J" }
];

/* Experience — most recent first. */
AB.experience = [
  {
    id: "jnj",
    company: "Johnson & Johnson",
    role: "AI/ML Engineer",
    place: "NJ",
    dates: "Oct 2025 – Present",
    badge: "Current",
    blurb: "Clinical-trial intelligence: LLM fine-tuning, forecasting and agentic feasibility workflows.",
    bullets: [
      "Fine-tuned **Gemma 3** with **QLoRA** in **Hugging Face TRL** to convert oncology eligibility criteria into **OMOP** cohort queries at **0.86 F1**, training on **1,200+** protocols and **real-world data (RWD)** processed via **PySpark** on **Databricks**.",
      "Developed a **CatBoost** enrollment forecaster on **Delta Lake** feature tables with **Unity Catalog** lineage, deployed via **MLflow** and **Docker** on **Amazon SageMaker** to score **2,400+** investigator sites weekly, lifting top-quartile precision from **0.41 to 0.50**.",
      "Architected an **agentic AI** workflow using **LangGraph**, **Google ADK**, and **Vertex AI**, with **MCP** tools pulling forecasts and patient counts and **RAG** over past protocols in **OpenSearch** to draft feasibility and Medical Impact Assessment reports.",
      "Built **FastAPI** microservices on **GKE** to serve agent workflows, with **BigQuery**, **Pub/Sub**, and **Dataflow** pipelines processing **100K+** records and 2 **Quickbase** integrations syncing PDF and Word reports downstream.",
      "Implemented **LLMOps** gates in **CI/CD** with **human-in-the-loop** review, **LLM-as-a-Judge** evals on 500 golden cases, drift monitoring, prompt-injection filters, and **PII redaction**, reducing hallucinated citations **17%** over 4 releases.",
      "Drove rollout to 4 oncology studies with a 5-person team, automating monthly retraining in **Airflow**; cut feasibility turnaround from **5 days to 2** and report cycles from 2–3 weeks to 2 days, with recommended sites enrolling **1.4x faster**."
    ]
  },
  {
    id: "oracle",
    company: "Oracle Health",
    role: "Machine Learning Engineer",
    place: "MO",
    dates: "Jan 2025 – Sep 2025",
    blurb: "Healthcare risk modelling, clinical NLP and RAG on Oracle Cloud Infrastructure.",
    bullets: [
      "Developed **PySpark** and **SQL** pipelines on **OCI Data Flow** that turned **FHIR R4** and **HL7 v2** records into deidentified feature tables for **30 day readmission** prediction, covering **600K+ encounters** under **HIPAA** with data quality checks.",
      "Trained a **ModernBERT NLP** classifier with **Hugging Face Transformers** and **PyTorch** on **1,800** annotated discharge notes to flag housing and transport needs, reaching **0.74 F1** and adding **4 social determinant features** for readmission scoring.",
      "Delivered the risk model in **Python** on **LightGBM** with **Optuna** tuning, **Scikit Learn** calibration, and **SHAP** explanations, raising **AUROC** from **0.69** on the **LACE** baseline to **0.73** after review with the care management team.",
      "Deployed the model as a **Docker** containerized **FastAPI** service on **Kubernetes (OKE)** with **MLflow** versioning and **CI/CD**, scoring **6K+** recent discharges nightly while **Evidently** reports tracked calibration across **4 hospitals**.",
      "Integrated a **RAG** prototype for care managers with **LangChain**, **Oracle 23ai AI Vector Search**, and **Llama 3.3** on **OCI Generative AI**, plus **prompt engineering** and **PHI** redaction, which **7 of 10** reviewers rated useful."
    ]
  },
  {
    id: "razorpay",
    company: "Razorpay",
    role: "Machine Learning Engineer",
    place: "India",
    dates: "Apr 2021 – Jul 2023",
    blurb: "Real-time fraud detection and large-scale payment ML infrastructure.",
    bullets: [
      "Built streaming feature pipelines on **Apache Flink** and **Kafka**, computing **90+ velocity and device features** over **2M+ daily transactions** into a **Redis** online store that answered lookups within **12ms p99** for **fraud detection**.",
      "Strengthened card and **UPI** fraud models by stacking **TensorFlow deep learning** autoencoder scores into **XGBoost** with **cost sensitive learning**, gaining **6 points** of **recall** at a flat **false positive rate** in **A/B tests**.",
      "Optimized festive sale readiness by compiling **XGBoost** with **Treelite**, autoscaling **Docker** services on **Kubernetes (EKS)**, and vetting releases through **AWS SageMaker** shadow tests, sustaining **1,200+ TPS** at **20ms p99** and **99.9% availability**.",
      "Streamlined **MLOps** retraining for **5 production models** through **Python** and **SQL** jobs in **Apache Airflow** on **Amazon EMR**, logging runs in **MLflow** and wiring **PSI** drift alerts that kept **AUC** above **0.88** between releases."
    ]
  }
];

/* Skills — "Label" or "Label::alias1,alias2" (aliases drive the highlight-in-experience feature). */
AB.skills = [
  { group: "Programming", icon: "{ }", items: ["Python", "SQL"] },
  { group: "Machine Learning", icon: "∿", items: [
    "PyTorch", "TensorFlow", "scikit-learn::scikit learn", "XGBoost", "LightGBM", "CatBoost",
    "Deep Learning", "Fraud & Anomaly Detection::fraud", "Feature Engineering::feature", "Optuna", "SHAP", "A/B Testing::a/b"
  ]},
  { group: "Generative AI & NLP", icon: "✦", items: [
    "LLMs::llm,gemma,llama", "RAG", "Agentic AI::agentic", "LangGraph", "LangChain", "Google ADK",
    "Model Context Protocol (MCP)::mcp", "Prompt Engineering", "LLM Fine-Tuning (QLoRA)::qlora,fine-tuned",
    "Hugging Face::hugging face", "BERT (ModernBERT)::bert", "Clinical NLP::nlp", "Vector Search::vector"
  ]},
  { group: "LLMOps & Responsible AI", icon: "⛨", items: [
    "LLM Evaluation (LLM-as-a-Judge)::llm-as-a-judge,evals", "Human-in-the-Loop::human-in-the-loop",
    "Guardrails::prompt-injection,redaction", "Prompt Injection Defense::prompt-injection"
  ]},
  { group: "MLOps & Serving", icon: "⚙", items: [
    "MLflow", "Docker", "Kubernetes", "FastAPI", "Flask", "Microservices", "CI/CD",
    "Shadow Deployments::shadow", "Model Monitoring::drift,evidently,psi", "Evidently", "PSI Drift::psi", "Lakehouse Monitoring"
  ]},
  { group: "Data Engineering", icon: "≋", items: [
    "Databricks", "Delta Lake", "Unity Catalog", "Apache Spark::pyspark,spark", "Apache Flink::flink", "Apache Kafka::kafka", "Apache Airflow::airflow", "Redis"
  ]},
  { group: "Cloud Platforms", icon: "☁", items: [
    "AWS::aws,sagemaker,eks,emr", "SageMaker", "Bedrock", "EMR", "EKS", "GCP::gcp,gke,bigquery,vertex", "Vertex AI::vertex",
    "GKE", "BigQuery", "Pub/Sub", "Dataflow", "OCI::oci,oke", "OCI Data Flow", "Generative AI (OCI)::oci generative", "OKE"
  ]},
  { group: "Healthcare & Life Sciences", icon: "✚", items: [
    "OMOP CDM::omop", "Real-World Data (RWD)::rwd,real-world", "Clinical Trial Analytics::clinical,oncology", "FHIR R4::fhir", "HL7 v2::hl7", "HIPAA"
  ]}
];

AB.education = [
  { school: "Saint Louis University", degree: "Master of Science in Computer Science", place: "Missouri, United States", dates: "Aug 2023 – May 2025" },
  { school: "Chandigarh University", degree: "Bachelor of Engineering in Electronics and Communication Engineering", place: "Punjab, India", dates: "Aug 2019 – Jun 2023" }
];

/* Pipeline stages for the interactive architecture diagram (drawn from real stack on the resume). */
AB.pipeline = [
  { id: "ingest", name: "Ingest", glyph: "⇢", stack: ["Apache Kafka", "Pub/Sub", "FHIR R4", "HL7 v2"],
    text: "Event and clinical streams land from Kafka and Pub/Sub; healthcare feeds arrive as FHIR R4 and HL7 v2.",
    proof: "Razorpay · 2M+ daily transactions  |  Oracle Health · 600K+ encounters" },
  { id: "process", name: "Process", glyph: "≋", stack: ["Spark / PySpark", "Apache Flink", "Dataflow", "OCI Data Flow"],
    text: "Batch and streaming jobs clean, de-identify and compute features — 90+ velocity and device features in real time.",
    proof: "Flink + Kafka features · 12ms p99 lookups from Redis" },
  { id: "store", name: "Feature Store", glyph: "▤", stack: ["Delta Lake", "Unity Catalog", "Redis", "BigQuery"],
    text: "Versioned Delta Lake feature tables with Unity Catalog lineage; a Redis online store for low-latency serving.",
    proof: "J&J · 2,400+ investigator sites scored weekly" },
  { id: "train", name: "Train", glyph: "◈", stack: ["PyTorch", "XGBoost", "CatBoost", "QLoRA / TRL", "Optuna"],
    text: "Gradient-boosted models, deep autoencoders, ModernBERT and QLoRA-tuned Gemma 3, tuned with Optuna and explained with SHAP.",
    proof: "Gemma 3 · 0.86 F1  |  LightGBM AUROC 0.69 → 0.73" },
  { id: "register", name: "Registry & CI/CD", glyph: "⛓", stack: ["MLflow", "Docker", "CI/CD", "Airflow"],
    text: "Every run is logged in MLflow, containerised with Docker and promoted through CI/CD with LLMOps gates and Airflow-driven retraining.",
    proof: "5 production models retrained automatically" },
  { id: "serve", name: "Serve", glyph: "⚡", stack: ["FastAPI", "Kubernetes (EKS · GKE · OKE)", "SageMaker", "Treelite"],
    text: "FastAPI microservices on Kubernetes, shadow-tested on SageMaker; Treelite-compiled XGBoost for tight latency budgets.",
    proof: "1,200+ TPS at 20ms p99 · 99.9% availability" },
  { id: "observe", name: "Observe", glyph: "◉", stack: ["Evidently", "PSI Drift", "LLM-as-a-Judge", "Guardrails"],
    text: "Drift, calibration and hallucination monitoring with human-in-the-loop review, prompt-injection filters and PII redaction.",
    proof: "−17% hallucinated citations over 4 releases" }
];

/* Suggested questions for the "Ask my resume" agent. */
AB.suggested = [
  "What fraud detection work has Abhilash done?",
  "Tell me about the LLM fine-tuning project",
  "Which cloud platforms and Kubernetes stacks?",
  "How is model drift monitored?",
  "What is the education background?",
  "Agentic AI with LangGraph and MCP"
];
