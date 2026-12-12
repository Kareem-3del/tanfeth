# Item matching, classification and data quality for a procurement price database (Arabic/English BoQ lines)

Scope note: research done 2026-12-01 with ~15 search/fetch calls. Numbers below are taken from the primary papers where they could be opened (Peeters/Bizer LLM entity matching, Singh & Diao UNSPSC-LLM, Italian CPV hierarchical cross-encoder, Swan/ArabicMTEB). Where only a search snippet or abstract was available, this is said explicitly. Two primary PDFs (BLS CPI-classification slides, Abdullahi et al. Nigerian UNSPSC paper) failed to download (DNS errors), so their details rely on abstracts/snippets.

## Q1. What matching/classification pipeline gives the best accuracy for Arabic BoQ lines at reasonable cost, and what accuracy should we expect?

### Takeaway
No published benchmark exists for Arabic BoQ lines, so accuracy has to be measured on our own labelled set. The evidence from adjacent tasks points to one design. (1) Deterministic Arabic and unit normalization plus attribute extraction. (2) Cheap candidate generation: blocking, char n-grams or BM25, and multilingual embeddings (multilingual-e5-large class), restricted to the UNSPSC tree. (3) A small fine-tuned cross-encoder, or a cheap LLM, that reranks a short candidate list. (4) Confidence-gated human review. Expected accuracy: top-level UNSPSC (segment/family) roughly 75–95% when trained on in-domain labels. Exact commodity (8-digit) code: roughly 50–60% top-1, and much lower if an LLM generates codes free-form without the candidate list. Pair-level "same item" matching: about 85–90% F1 on hard product benchmarks with the best LLMs or fine-tuned matchers.

### Cited Findings

**Entity/product matching — learned and LLM matchers (reported F1 and cost)**
- Ditto (Li et al., VLDB 2021) treats entity matching as sequence-pair classification with BERT-style PLMs. It reports up to 19 F1 points over the previous state of the art on benchmarks, and 96.5% F1 matching two company datasets of 789K and 412K records. On WDC it beat DeepMatcher with only half the training data — [Ditto, arXiv 2004.00584](https://arxiv.org/abs/2004.00584); [VLDB PDF](https://www.vldb.org/pvldb/vol14/p50-li.pdf); [code](https://github.com/megagonlabs/ditto)
- Peeters, Steiner & Bizer, "Entity Matching using Large Language Models" (latest version). The WDC Products test set has 259 positive and 989 negative pairs, with 80% corner cases. Zero-shot F1 on WDC Products: GPT‑4 89.61, GPT‑4o 87.64, GPT‑4o‑mini 81.15, Llama‑3.1‑70B 83.67, Mixtral 53.37. Fine-tuned baselines on WDC: Ditto 84.90, RoBERTa 77.53. Fine-tuned GPT‑4o‑mini reaches 88.89 on WDC — [arXiv 2310.11244v4](https://arxiv.org/html/2310.11244v4)
- Same paper, generalization: PLM matchers fine-tuned on another dataset and tested on WDC Products drop to 16–56 F1 (e.g. Ditto trained on Abt‑Buy gets 48.74), whereas zero-shot GPT‑4 gets 89.61. In-context demonstrations and matching rules did not reliably help on WDC: GPT‑4 6-shot handpicked scores 87.23 and learned rules 87.06, both below its zero-shot score — [arXiv 2310.11244v4](https://arxiv.org/html/2310.11244v4)
- Same paper, cost at August 2024 prices, per 1,000 pairs zero-shot: GPT‑4 ≈ $4.74, GPT‑4o ≈ $0.24, GPT‑4o‑mini ≈ $0.06. With 10-shot demonstrations: GPT‑4 ≈ $30, GPT‑4o ≈ $2.54. Fine-tuned GPT‑mini inference is about $0.03 per 1,000 pairs (the table layout is ambiguous). Zero-shot latency is about 0.5–2.2 s per pair for hosted models; quantized Llama fine-tunes take 0.30 s — [arXiv 2310.11244v4](https://arxiv.org/html/2310.11244v4)
- The authors recommend PLM matchers when training data is plentiful and unseen entities are rare, because they are cheap. They recommend LLMs when unseen entities are common or labels are costly. If top LLMs are too expensive, fine-tune a small hosted model (GPT‑mini). If data must stay local, use an open-source LLM with training data or rules, at slightly lower F1 — [arXiv 2310.11244v4](https://arxiv.org/html/2310.11244v4)
- LLM-generated similarity scores correlate 0.75–0.85 with cosine similarity and 0.73–0.83 with Generalized Jaccard. Classic string similarity therefore carries much of the same signal and works as a cheap first stage — [arXiv 2310.11244v4](https://arxiv.org/html/2310.11244v4)

**Probabilistic record linkage / blocking (classic)**
- Splink (UK Ministry of Justice) implements the Fellegi–Sunter model. It estimates m/u parameters with EM on unlabelled data or trains them from labels, and uses blocking rules (equi-join predicates) to limit candidate pairs. MoJ reports linking about 15 million records in under an hour. The model assumes comparisons are independent — [GOV.UK on Splink](https://www.gov.uk/government/publications/joined-up-data-in-government-the-future-of-data-linking-methods/splink-mojs-open-source-library-for-probabilistic-record-linkage-at-scale); [Splink Fellegi‑Sunter guide](https://moj-analytical-services.github.io/splink/topic_guides/theory/fellegi_sunter.html); [mismo FS explainer](https://nickcrews.github.io/mismo/concepts/fs)

**Arabic / multilingual embeddings**
- ArabicMTEB (Swan paper, NAACL Findings 2025) covers 8 task types over 94 datasets. Average scores: multilingual‑e5‑large (560M params) 61.65 (retrieval 64.01, STS 59.45); multilingual‑e5‑base (278M) 55.29; multilingual‑e5‑small (118M) 55.06; Swan‑Large (7.23B) 62.45 (retrieval 65.63); Swan‑Small (164M) 57.33 — [Swan & ArabicMTEB, arXiv 2411.01192](https://arxiv.org/html/2411.01192v3)
- On the same benchmark, Arabic-only BERT encoders used directly as embedders do poorly on retrieval: ARBERTv2 15.12, CAMeLBERT 9.21, AraBERT‑v2‑base 8.62. They stay competitive on classification (about 55.7–56.9). They are good backbones to fine-tune, but poor out-of-the-box similarity models — [arXiv 2411.01192](https://arxiv.org/html/2411.01192v3)
- OpenAI text-embedding-3 appears only in the paper's domain-specific table (large 82.20 avg, small 68.65), with no task breakdown. BGE‑M3 was not evaluated — [arXiv 2411.01192](https://arxiv.org/html/2411.01192v3)
- The appendix leaderboard lists slightly different Swan numbers (62.11 / 57.21), an internal inconsistency in the paper — [arXiv 2411.01192](https://arxiv.org/html/2411.01192v3)

**UNSPSC classification — published results**
- Singh & Diao (IJCI, Dec 2024) prompted GPT‑4 to output UNSPSC codes for a 50,000-line sample of State of California purchase orders. The sample has 7,658 commodity, 1,821 class, 388 family and 57 segment codes. The best setting (few-shot, temperature 0) scored commodity 10.80%, class 29.01%, family 40.31%, segment 54.59%. Accuracy rose monotonically up the hierarchy, and temperature 0 was always best — [Singh & Diao, arXiv 2503.04728](https://arxiv.org/pdf/2503.04728)
  - Conflict: a ResearchGate abstract/snippet for this work says "up to 90% at segment level when LLM is provided with context". The full text read here reports at most 54.59% at segment level. Treat the 90% as unverified — [ResearchGate](https://www.researchgate.net/publication/386872758_Leveraging_Large_Language_Models_For_Optimized_Item_Categorization_using_UNSPSC_Taxonomy)
- Singh & Diao cite Hrysha & Grondahl ("Large-scale product classification to recommend suppliers in procurement systems"). There, RoBERTa reached mF1 0.912 / wF1 0.904 at UNSPSC class level, but fell to about 50–55% mF1 on a larger, more diverse dataset. This is a secondary citation; I did not open the original — [Singh & Diao, arXiv 2503.04728](https://arxiv.org/pdf/2503.04728)
- Abdullahi et al. classified Nigerian government tenders to UNSPSC. Per the abstract, SVM was the best model, with 93% accuracy on a train/test split, 92% under k-fold CV, and per-class precision up to 98%. I could not open the full text to confirm the dataset size or which UNSPSC level these figures refer to — [ResearchGate](https://www.researchgate.net/publication/378950459_Development_of_machine_learning_models_for_classification_of_tenders_based_on_UNSPSC_standard_procurement_taxonomy)

**CPV (EU) classification of tender text — published results**
- Italian tenders, CPV 2008 (9,454 labels, 6,531 leaves, depth up to 7, 67M contracts; 5,366 labels have fewer than 100 records). Hierarchical precision@1: top-down Random Forest on SVD features 0.540 micro / 0.325 macro; hierarchical BERT cross-encoder (HCE) 0.533 / 0.327; flat "big-bang" RF only 0.217. HCE top‑k micro hP: k=1 0.533, k=3 0.598, k=5 0.602. On 22 classes unseen in training, HCE macro hP was 0.333 versus 0.019 for RF. The cross-encoder generalizes zero-shot to new codes but is slower — [arXiv 2405.09983](https://arxiv.org/html/2405.09983v2)
- Dutch municipality (Zwolle) proof of concept with one model per CPV level: about 76% accuracy at the top CPV level (44 of 45 categories had ≥50 observations), and the top few suggestions often contained the right code — [Haskoning](https://www.haskoning.com/en/projects/using-machine-learning-to-predicting-cpv-codes-from-tender-text)
- Kayte & Schneider-Kamp (2019): an LSTM generated tender titles (97% accuracy) and an SVM then predicted CPV from them (95%). This is a small, specific setup — [SciTePress](https://www.scitepress.org/Papers/2019/83627/83627.pdf)
- 30,000 Swedish tenders, single- and multi-label CPV: GRU with attention was best among the deep models — [CLiC-it 2023](https://preview.aclanthology.org/moar-dois/2023.clicit-1.47.pdf)
- The EU Publications Office's TED pipeline uses a scikit-learn model that gives confidence scores and keeps only codes above a threshold. An NLP/deep-learning CPV classifier is under development — [Publications Office](https://op.europa.eu/en/web/about-us/public-procurement-procedure-view); [Interoperable Europe](https://interoperable-europe.ec.europa.eu/collection/public-sector-tech-watch/standardising-references-eu-procurement-contracts-help-ai)

**Hierarchy-aware / retrieval-constrained LLM classification (customs HS codes as the closest analogue)**
- HSGraphAgent (ACL 2026) does top-down traversal of an HS knowledge graph with constraint checks at each level. It reports consistent gains over direct generation and over retrieval-augmented baselines on 4- and 6-digit HS benchmarks — [ACL Anthology 2026.acl-long.2072](https://aclanthology.org/2026.acl-long.2072/)
- A 2026 paper on regulation-driven fine-grained classification notes a weakness of flat "evidence RAG + candidate rerank" baselines: they do not restrict candidates to the children of the current node — [arXiv 2607.10588](https://arxiv.org/pdf/2607.10588)
- Korean customs (2021): retrieval of similar past rulings over 129,084 cases gave 95.5% top‑3 accuracy over 265 HS subheadings, and 0.82 top‑3 in an 11-case pilot — [arXiv 2111.01663](https://ar5iv.labs.arxiv.org/html/2111.01663)

**Official-statistics analogue (classifying free-text product descriptions for price indices)**
- The Czech Statistical Office classifies scanner data into COICOP with ML (logistic regression); about 10,000 new products a month need classification — [CZSO 2024](https://www.czso.cz/documents/10180/219149114/32019724q1_sixta_89_101.pdf)
- BIS Project Spectrum turned product descriptions into text embeddings and classified them with classic ML, with a production pipeline for new products and an iterative improvement loop — [BIS](https://www.bis.org/publ/othp109.pdf)
- Statistics Canada built evaluation criteria and a quality framework for ML coding of scanner and web-scraped price data before CPI use — [StatCan 2021](https://www150.statcan.gc.ca/n1/pub/11-522-x/2021001/article/00012-eng.pdf); [ASA proceedings](https://ww2.amstat.org/meetings/proceedings/2020/data/assets/pdf/1505376.pdf)
- A June 2026 preprint argues that transparent rules plus bag-of-words models, with a reliability-weighted human-in-the-loop labelling protocol, can be enough for receipt-to-CPI coding — [arXiv 2606.02004](https://arxiv.org/html/2606.02004v1)

**Attribute extraction (enables hedonic/like-for-like comparison)**
- WDC PAVE (Brinkmann, Baumann, Bizer 2024): GPT‑4 reached 91% F1 on attribute-value extraction, 10 points above the best PLM baseline. With normalization, it scored 95% on string wrangling and 98% on name expansion when given training-derived demonstrations. Benchmark size varies across versions: 1,420 offers from 87 websites, or 565 offers from 59 websites in another abstract — [arXiv 2403.02130](https://arxiv.org/abs/2403.02130v4)
- ExtractGPT (Brinkmann, Shraga, Bizer): best average F1 85–86% zero/few-shot. Llama‑3‑70B is only about 3 points below GPT‑4. Fine-tuned GPT‑3.5 matched GPT‑4 but generalized worse to unseen attribute values — [arXiv 2310.12537](https://arxiv.org/html/2310.12537v3)

**Arabic text normalization tooling**
- CAMeL Tools provides `normalize_alef_ar` (alef variants to bare alef), `normalize_alef_maksura_ar` and `normalize_teh_marbuta_ar` (teh marbuta to heh), plus `camel_tools.utils.dediac.dediac_ar` for diacritics — [CAMeL Tools normalize docs](https://camel-tools.readthedocs.io/en/master/api/utils/normalize.html); [usage gist](https://gist.github.com/avriiil/6a67ac6630fc22d88d6ff8d1abbfa9b3); [Julia binding listing dediac](https://docs.juliahub.com/QuranTree/Ze2JD/0.1.0/man/camel/external)
- Lucene's ArabicNormalizer (a common search-engine baseline) removes harakat and tatweel and normalizes alef, yeh and teh marbuta forms — [Lucene ArabicNormalizer](https://lucene.apache.org/core/8_5_1/analyzers-common/org/apache/lucene/analysis/ar/ArabicNormalizer.html)
- CAMeL Tools paper (LREC 2020) — [ACL Anthology 2020.lrec-1.868](https://aclanthology.org/2020.lrec-1.868v2.pdf)

**Units of measure (UN/ECE Recommendation 20, Rev. 11e via Peppol list)**
- Confirmed codes: `LS` lump sum, `EA` each, `C62` one (synonym "unit"), `H87` piece, `KGM` kilogram, `LTR` litre, `HUR` hour, `DAY` day, `KT` kit, `E51` job. Pack-type multiples also exist, e.g. `CNP` hundred pack, `DZP` dozen pack, `HBX` hundred boxes, `DRL` dozen roll — [Peppol UNECERec20 codelist](https://docs.peppol.eu/pracc/espd/codelist/UNECERec20)
- Rec 20 is a single code list for units of length, mass, volume and other quantities, including units of count — [UN Digital Library, Rec 20](https://digitallibrary.un.org/record/635432)

### Inferences
- **Recommended pipeline, given the evidence.**
  1. **Normalize.** Use CAMeL/Lucene-style rules (alef/hamza forms, alef maksura/yaa, teh marbuta/heh, dediacritize, tatweel removal, Arabic-Indic digits ٠–٩ and Persian ۰–۹ to ASCII, Arabic decimal separator ٫, unit tokens such as مم/ملم/mm), and expand an abbreviation lexicon. Keep the raw text untouched alongside.
  2. **Segment the line.** Split action from object: توريد / تركيب / توريد وتركيب / صيانة / تشغيل go to a `scope` attribute, not into the item name.
  3. **Extract attributes.** Use regex and gazetteers first (diameters, grades, mm/cm/inch, kVA, GB, i5/i7, brand lists). Fall back to an LLM extraction pass only for lines the rules leave unresolved. PAVE/ExtractGPT show 85–91% F1 for LLM extraction; rules are near-free and auditable.
  4. **Generate candidates.** Block on scope, UoM dimension and the extracted head noun. Then take the union of BM25/char‑3–5gram TF‑IDF hits and multilingual‑e5‑large (or a fine-tuned Swan/e5) embedding kNN over (a) already-labelled price observations and (b) UNSPSC commodity titles in Arabic and English.
  5. **Decide.** A small cross-encoder (fine-tuned multilingual e5/XLM-R or CAMeLBERT) or a cheap LLM picks among roughly 10–20 candidates, constrained to valid tree nodes. Never let the LLM free-generate an 8-digit code: free generation gave about 11% commodity accuracy for GPT‑4 in Singh & Diao.
  6. **Route by confidence.** Low confidence goes to the existing review queue.
- **Cost.** Embedding plus a cross-encoder runs locally at near-zero marginal cost. Even a hosted small LLM on every pair is cheap at scale: about $0.06 per 1,000 zero-shot pairs at 2024 GPT‑4o‑mini prices, i.e. about $60 per million candidate pairs. The binding constraint is therefore data residency (R‑10), not money. That argues for a locally hosted open model (Llama‑3.1‑70B class is only a few F1 points behind GPT‑4 on WDC) or a KSA-region endpoint.
- **Expected accuracy to plan for.**
  - Segment/family: about 75–95% with in-domain supervised models, based on the 76% Zwolle, 93% Nigeria and 0.91 mF1 RoBERTa figures.
  - Commodity top‑1: about 50–60%. Top‑5: about 60–75%, which is good enough to drive a "pick one of five" reviewer UI.
  - "Same thing" pair matching: about 85–90% F1, consistent with GPT‑4/Ditto on WDC hard cases.
  - Arabic BoQ text is shorter and more formulaic than web offers. Rebar and concrete lines may do better, IT lines with model numbers worse. This must be measured.
- **Two-level target.** The price comparison key should not be the UNSPSC commodity alone. Use (UNSPSC commodity or class) + normalized scope + key attributes (e.g. rebar diameter and grade) + UoM dimension. UNSPSC is too coarse for pricing: one rebar commodity code covers all diameters.
- **Composite and lump-sum lines.** Treat `scope` (supply / install / supply+install / maintenance / O&M) and `pricing_basis` (unit-rate vs lump sum `LS`/`E51` job) as hard blocking keys. Lump-sum lines (مقطوعية) should be excluded from unit-price statistics unless a quantity breakdown exists. They can be compared only to other lump-sum lines of the same scope and similar contract size.
- **Units.** Map every unit string to a Rec 20 code plus a physical dimension (mass, length, area, volume, count, time, lump). Convert within a dimension: TNE↔KGM ×1000, linear m, m², m³. Flag dimension mismatches as errors, e.g. rebar priced per م² or "each". Pack-size multiples (box of 10, dozen) should be parsed into `pack_qty` so prices normalize to a base unit. The ×1000 unit-slip detector should compare the observation's price against the comparable-group median in both the declared and the converted unit.

### Gaps
- No published benchmark or accuracy figure exists for Arabic procurement/BoQ line classification or matching. Measure on a hand-labelled gold set: suggest ≥1,000 lines stratified by segment and by entity, with double annotation.
- BGE‑M3 Arabic scores were not found; ArabicMTEB did not evaluate it. Check the live MTEB leaderboard Arabic tab before choosing.
- Exact Ditto F1 on WDC Products by training-set size was not extracted. Only the Peeters re-run number, 84.90, is cited.
- Rec 20 codes `TNE` (tonne), `MTR` (metre), `MTK` (m²), `MTQ` (m³), `SET`, `PR`, `MON`, `BX` were not confirmed by the fetched page, probably because of truncation. Verify against the official UNECE Rec 20/21 Excel. Some packaging codes moved to Rec 21 in later revisions.
- Farasa was not researched (budget). CAMeL Tools `dediac_ar` behaviour is documented only by name in the sources found.
- No 2025–2026 paper was found that reports retrieve-then-LLM-rerank accuracy specifically on UNSPSC. The HS-code literature is the closest evidence.
- The full text of the BLS CPI-classification slides (which mention active learning) and the Nigerian UNSPSC paper could not be downloaded.

## Q2. Which fields and confidence scores should each price observation carry (data quality, provenance, dedup, sharing, RAG)?

### Takeaway
Each observation should keep three things separate: the raw source text, the normalized/derived fields, and a per-step confidence with provenance (method + model version + reviewer). A combined "comparability" score should gate whether the observation enters statistics. Sharing across entities is mostly governed by NDMO/SDAIA data-classification and data-sharing rules rather than PDPL. PDPL covers natural persons only, so supplier company names are generally outside it, but sole proprietors and named individuals are not. Prices should be shown only with citations to source observations and must never be generated by an LLM.

### Cited Findings
- The TED/Publications Office CPV pipeline keeps model confidence scores and accepts only codes above a threshold. This is a production precedent for storing a per-classification confidence — [Publications Office](https://op.europa.eu/en/web/about-us/public-procurement-procedure-view)
- The Fellegi–Sunter/Splink match weight is a log Bayes factor; the total pair score is the prior plus the sum of per-field weights. This gives an interpretable, additive per-field match confidence to store with each link — [mismo FS concepts](https://nickcrews.github.io/mismo/concepts/fs); [Splink theory](https://moj-analytical-services.github.io/splink/topic_guides/theory/fellegi_sunter.html)
- Statistical agencies treat ML classification of price records as a quality-controlled step with explicit evaluation criteria before data enters an index. Statistics Canada built a quality framework for automated product coding of scanner data — [StatCan 2021](https://www150.statcan.gc.ca/n1/pub/11-522-x/2021001/article/00012-eng.pdf); [ASA proceedings](https://ww2.amstat.org/meetings/proceedings/2020/data/assets/pdf/1505376.pdf)
- PDPL protects the personal data of natural persons in KSA, not legal entities. Personal data is any information that can identify a person directly or indirectly, alone or combined with other data. Processing for professional or commercial purposes is in scope — [DataGuidance GDPR–PDPL comparison](https://www.dataguidance.com/sites/default/files/DG-gdpr-pdpl-comparison-report_0.pdf); [Securiti](https://securiti.ai/saudi-arabia-personal-data-protection-law); [Usercentrics](https://usercentrics.com/?p=31908)
- NDMO/SDAIA data governance covers five topics: data classification by public entities, personal data protection, data sharing between public entities, freedom of information, and open data. The standards apply to all public entities and to business partners handling government data — [Kiteworks summary of SDAIA interim regulations](https://www.kiteworks.com/guide-saudi-data-and-artificial-intelligence-authority-sdaia-national-data-governance-interim-regulations/); [Fortra on NDMO](https://www.fortra.com/blog/understanding-NDMO-standards)
- NDMO classification has four impact-based levels. Sources disagree on the middle names: "Top Secret / Secret / Restricted / Public" versus "Top Secret / Secret / Confidential / Public". An aggregation rule applies: a combined dataset takes the highest classification of its parts — [IAU data classification policy](https://www.iau.edu.sa/sites/default/files/resources/dict.i.06-21.cs_.e.v2.0_data_classification_policy.pdf); [Fortra](https://dataclassification.fortra.com/blog/understanding-NDMO-standards); [MoF open data policies](https://budget.mof.gov.sa/en/generalservcies/open-data/Documents/PoliciesEn.pdf)
- Under the procurement law, the Ministry of Finance collects tender information and publishes it on the government procurement portal (Etimad). Etimad lets the public view completed tenders and award details by entity — [GTPL (MoF)](https://www.mof.gov.sa/en/Documents/Government_Tenders_and_Procurement_Law.pdf); [MoH guidance on viewing awards](https://www.moh.gov.sa/en/ministry/about/pages/tenders-and-procurement.aspx); [GASTAT](https://www.stats.gov.sa/en/tenders-and-procurement)
- A new Government Tenders and Procurement Law was approved in August 2026 (sources give 4 or 5 August). Its rules on publishing award values and supplier names were not found — [Greenberg Traurig](https://www.gtlaw.com/ar/insights/2026/8/the-kingdom-of-saudi-arabia-approves-new-government-tenders-and-procurement-law); [Clyde & Co](https://www.clydeco.com/en/insights/2026/10/saudi-arabia-new-government-tenders-procurement)
- Grounding and hallucination evidence for LLM explanation: the Peeters et al. error analysis shows LLM explanations of match decisions can be parsed and checked against structured similarity, with more than 80% mean accuracy on most error-type classifications — [arXiv 2310.11244v4](https://arxiv.org/html/2310.11244v4)

### Inferences
- **Recommended fields per price observation.**
  - Identity and provenance:
    - `obs_id`
    - `source_type`: contract line / awarded offer / losing offer / PO / market quote
    - `source_doc_id` and `line_no`
    - `tender_id` (Etimad reference)
    - `contract_id`
    - `entity_id` (pseudonymized for sharing)
    - `supplier_id` (unified number or CR, pseudonymized for sharing)
    - `ingested_at`, `ingest_pipeline_version`
    - `raw_text_ar`, `raw_text_en`, `raw_unit`, `raw_qty`, `raw_unit_price`, `raw_total`
  - Time and place: `price_date` (award or contract date) with a `date_basis` field; `region` and city; `delivery_location`.
  - Money:
    - `currency`
    - `vat_status`: incl / excl / unknown
    - `unit_price_excl_vat`, `total_excl_vat`
    - `qty_x_price_total_check`, a boolean or residual for qty × unit price ≈ total
    - `price_index_base`, for later deflation
  - Normalization:
    - `norm_text`
    - `scope`: supply / install / supply+install / maintenance / O&M / service
    - `pricing_basis`: unit rate / lump sum / provisional sum / percentage
    - `uom_rec20`, `uom_dimension`, `pack_qty`, `base_unit_qty`, `base_unit_price`
    - `attributes{}` (JSON: material, diameter, grade, brand, model, capacity), with per-attribute `extraction_method` and confidence
  - Classification: `unspsc_code`, `unspsc_level_reached`, `class_conf`, top‑k alternatives and `class_method` (rule / embed‑kNN / cross‑encoder / LLM / human), plus `model_version`.
  - Matching: `comparable_group_id` (the canonical item), `match_conf`, `match_method`, `matched_by`.
  - Quality flags:
    - `outlier_score`, a robust z or MAD against the comparable group
    - `unit_slip_flag`, the ×1000 check
    - `dimension_mismatch_flag`
    - `composite_line_flag`
    - `duplicate_of`
    - `review_status`, `reviewer_id`, `review_reason`
  - Overall:
    - `comparability_score`, computed as class_conf × match_conf × attribute completeness × unit certainty × (1 − outlier penalty)
    - `include_in_stats`, a boolean driven by threshold plus review
    - `data_classification`, the NDMO level
- **Deduplication across sources.**
  - The same tender yields multiple offers plus the final contract. Link them on `tender_id` and the BoQ line number or line-text match.
  - Mark the awarded offer and the contract line as one "transaction" cluster. Losing offers are separate "bid" observations, kept for bid-spread analysis but weighted differently from transaction prices.
  - Change orders and quantity revisions should version the contract observation, not duplicate it.
  - Use Fellegi–Sunter/Splink with blocking on tender_id and entity for cross-source links. Per-field weights make the link explainable.
- **Sharing across entities.**
  - Contract award data on Etimad is already visible publicly to some degree, which supports treating line-level prices as low-sensitivity. However, the NDMO aggregation rule means the combined cross-entity dataset may need a higher classification than any single published record. A formal classification decision by the data owner (MoF/NDMO process) is needed before cross-entity sharing.
  - Practical default: show entity and supplier as pseudonymous IDs or bands (entity type, region), and show supplier names only where already public on Etimad.
  - Apply small-cell suppression: do not show a statistic based on fewer than about 3 entities, or fewer than 3–5 suppliers, to prevent re-identification of a single contract's price.
  - PDPL matters only where a supplier is an individual or sole proprietor, or where contact persons or individual names appear in documents. Strip those fields at ingestion.
- **RAG for explanations.**
  - The estimate must be computed deterministically from stored observations (median or hedonic model). The LLM only verbalizes it.
  - Pass the LLM the computed numbers and the cited `obs_id`s, and require every number in the output to appear in the provided context.
  - Post-validate with a regex over numbers in the output against the context set, and reject or strip any uncited number.
  - Show source contracts as links to the observation records, not as LLM paraphrase.

### Gaps
- The primary NDMO "Data Classification Policy" and "Data Sharing Policy" texts were not fetched. The level names conflict across secondary sources, and the specific rules for inter-entity sharing of contract prices were not confirmed.
- The new August 2026 procurement law's provisions on publishing award values and supplier names were not found. Whether Etimad publishes line-level (BoQ) prices, as opposed to total award values, was not confirmed.
- No source was found on PDPL treatment of sole proprietors specifically.
- No published standard for a per-observation confidence schema in procurement price databases was found. The field list above is a synthesis, not a cited standard. OCDS item guidance was not fetched (budget).

## Q3. How should reviewer decisions feed back to improve matching (active learning)?

### Takeaway
Store every review decision as a labelled training pair with its context and the model's prediction. Retrain or recalibrate on a schedule, choose what humans review by uncertainty and impact (price volume or value), and track drift via the reviewer override rate. Statistical agencies doing the same task for CPI already run this loop.

### Cited Findings
- BLS's CPI work on classifying department-store scanner data covers ML classifiers, confusion-matrix analysis and active learning for model updates. This is from the conference listing and search snippet; the slides could not be downloaded — [BLS/FCSM 2024 slides](https://assets.fcsm.gov/assets/files/docs/2024-conference-docs/K/K1.5_Williams.pdf)
- BIS Project Spectrum used embeddings + classic ML with an iterative improvement loop and a production pipeline for newly appearing products — [BIS](https://www.bis.org/publ/othp109.pdf)
- A 2026 preprint proposes a reliability-weighted human-in-the-loop labelling protocol for receipt-to-CPI coding, where annotator reliability weights the labels, combined with transparent rules and bag-of-words models — [arXiv 2606.02004](https://arxiv.org/html/2606.02004v1)
- Splink/Fellegi–Sunter parameters can be estimated by EM on unlabelled data or trained from labelled pairs. Reviewer-labelled pairs can therefore directly re-estimate m/u probabilities per field — [mismo FS](https://nickcrews.github.io/mismo/concepts/fs); [Splink](https://moj-analytical-services.github.io/splink/topic_guides/theory/fellegi_sunter.html)
- The hierarchical cross-encoder's zero-shot ability on unseen CPV codes (macro hP 0.333 on unseen vs 0.019 for RF) means a cross-encoder can absorb new reviewer-confirmed codes without retraining a whole flat classifier — [arXiv 2405.09983](https://arxiv.org/html/2405.09983v2)
- In Peeters et al., fine-tuning a small LLM (GPT‑mini) on labelled pairs raised WDC F1 from 81.15 zero-shot to 88.89, and fine-tuning was much cheaper per inference than few-shot prompting. Accumulated reviewer labels are worth turning into a fine-tuning set — [arXiv 2310.11244v4](https://arxiv.org/html/2310.11244v4)
- ExtractGPT found that fine-tuned models generalized worse to unseen attribute values than prompted GPT‑4. Keep a prompted or zero-shot fallback for new value types — [arXiv 2310.12537](https://arxiv.org/html/2310.12537v3)

### Inferences
- **Loop design.**
  1. Each reviewer action (accept / change code / change comparable group / split composite line / fix unit / mark outlier valid or invalid) writes a `review_event`: obs_id, field, old value, new value, model prediction and confidence, reviewer, timestamp, free-text reason.
  2. Accepted corrections immediately go into a "gold memory": an exact or near-duplicate lookup table and the kNN index. Identical future lines are then auto-resolved with the reviewer's label (high confidence, method = `human_memory`). This is the cheapest win, because BoQ lines repeat heavily across entities.
  3. Periodic (e.g. monthly) retraining of the cross-encoder or classifier and recalibration of the confidence thresholds (isotonic/Platt) on review events. Run a held-out gold set as a regression test before promoting a model version.
  4. Selection for review should be by uncertainty × impact (line value or contribution to a published statistic), plus a small random sample (e.g. 1–2%) of auto-accepted lines. The random sample gives an unbiased estimate of auto-accept precision and catches confident errors.
  5. Use reviewer agreement: double-review a sample to measure inter-annotator agreement, and weight labels by reviewer reliability, following the 2026 CPI preprint.
- **Drift monitoring.** Track per segment and per entity over time:
  - auto-accept share
  - reviewer override rate on auto-accepted samples
  - mean class confidence
  - new-vocabulary rate (OOV tokens and unseen brands or models)
  - share of lines with unit-dimension mismatch
  - distribution shift of embedding centroids

  Alert when the override rate on the random audit sample exceeds a threshold, e.g. 5%.
- **Threshold policy.**
  - Start conservative: auto-accept only when class_conf and match_conf exceed thresholds set so that measured precision on the gold set is ≥95%.
  - Everything else goes to review, presented as top‑5 suggestions; the CPV top‑k evidence shows the right code is usually in the top few.
  - Loosen thresholds per segment as audit precision proves out.

### Gaps
- No quantitative published result on active-learning label savings for procurement or BoQ text was found, e.g. labels needed to reach X% accuracy. The BLS slides, which may have numbers, were unreachable.
- No source on how many reviewer labels per UNSPSC commodity are needed before a supervised model beats the embedding-kNN baseline. This must be measured empirically.
