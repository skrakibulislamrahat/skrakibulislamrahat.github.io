# SK Rakib Ul Islam Rahat — Research Portfolio

Faculty-facing academic portfolio for **SK Rakib Ul Islam Rahat**, a **Computer Science PhD student at Wright State University** working on trustworthy artificial intelligence, medical imaging, reliable machine learning, and knowledge engineering.

## Research focus

- Trustworthy AI for medical imaging
- Dataset shift and external validation
- Probability calibration and high-confidence error
- Shortcut learning and dataset artifact auditing
- Explainable AI and model diagnostics
- Knowledge engineering, semantic representations, and neurosymbolic AI

## Selected research

### Artifact-driven shortcut learning in retinal AI
Research on whether diabetic-retinopathy models exploit non-pathological image artifacts such as borders, padding, and overlays, with external validation and attribution-based auditing.

Repository: [Exposing_Dataset_Artifacts](https://github.com/skrakibulislamrahat/Exposing_Dataset_Artifacts)

### Semantic transport failure across chest X-ray benchmarks
Cross-dataset reliability study testing whether superficially similar pneumonia and opacity labels behave as interchangeable prediction tasks across Kaggle, RSNA, and CheXpert. The project includes five-seed DenseNet-121 training, calibration/high-confidence-error analysis, and source-only operating-point transfer.

Repository: [semantic-shift-chest-xray](https://github.com/skrakibulislamrahat/semantic-shift-chest-xray)

### Calibration and reliability under dataset shift
Experimental work on probability calibration, seed stability, source-to-target transfer, and external evaluation on APTOS 2019 and Messidor-2.

Repository: [calibration-aware-dr-reliability](https://github.com/skrakibulislamrahat/calibration-aware-dr-reliability)

### Lightweight diabetic-retinopathy screening models
Five-fold evaluation of EfficientNet-B0, MobileNetV2, and SqueezeNet for resource-constrained retinal screening, including out-of-fold evaluation and pairwise statistical comparison.

Repository: [Lightweight_DR_Detection_Models](https://github.com/skrakibulislamrahat/Lightweight_DR_Detection_Models)

### Explainable multimodal retinal-AI prototype
Image + structured-feature fusion architecture with Grad-CAM and SHAP. The repository explicitly documents that the structured metadata used in the prototype are synthetic and should not be interpreted as patient-level clinical evidence.

Repository: [Multimodal_Framework_Research](https://github.com/skrakibulislamrahat/Multimodal_Framework_Research)

## Publications and service

The [academic CV](https://skrakibulislamrahat.github.io/resume.html) lists the published papers, accepted work, and preprint. Recent papers include [retinal calibration under dataset shift](https://doi.org/10.1007/s44163-026-02520-5) in *Discover Artificial Intelligence* and [cross-dataset reliability of chest radiograph models](https://doi.org/10.7759/cureus.119832) in *Cureus*.

- [Portfolio](https://skrakibulislamrahat.github.io/)
- [Google Scholar](https://scholar.google.com/citations?user=0X1eRi8AAAAJ)
- [Web of Science review record](https://www.webofscience.com/wos/author/record/PSL-5503-2026)
- [ORCID](https://orcid.org/0009-0005-0744-8398)

## Featured experiment

The homepage compares two panels of the same APTOS photograph from Figure 2 of the [retinal cropping report](https://github.com/skrakibulislamrahat/Exposing_Dataset_Artifacts/blob/main/report/CS7830_Report.pdf). The optional replay wipes between the two recorded views. The reported sensitivity and external ROC-AUC measurements are aggregate results from three training seeds.

## Portfolio and CV maintenance

Update `data/site-data.js` with verified publications, project information, and dated Scholar and Web of Science figures. Published papers, accepted articles, and preprints have separate categories. Record reviews in the service section.

The homepage uses `css/portfolio.css` and `js/portfolio.js`. The research map, paired retinal magnifiers, and optional motion effects each have matching CSS and JavaScript files. The map opens in the first-screen workbench or below the research record as visitors scroll. The magnifiers sample the same relative position in each image, so they help visitors inspect the crop without claiming anatomical registration.

The colour theme follows the visitor's system until they select an appearance. System reduced motion and the footer motion switch control animation. The retinal photographs and research results remain visible with motion off.

Rebuild both CV formats from the academic data and `scripts/cv-template.html`:

```sh
python -m pip install reportlab
python scripts/build_cv.py
```

The outputs are `resume.html` and `assets/Rahat_Academic_CV.pdf`. Inspect the PDF pages after changing content. The site is served as static files on GitHub Pages. For local development, run `python -m http.server 8765` at the repository root.
