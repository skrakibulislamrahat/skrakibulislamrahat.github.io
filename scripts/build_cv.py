#!/usr/bin/env python3
"""Rebuild the public academic CV. Install reportlab, then run this script."""
from datetime import datetime
from html import escape
import json
from pathlib import Path
from string import Template
from tempfile import TemporaryDirectory
import xml.etree.ElementTree as ET

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import KeepTogether, PageBreak, Paragraph, SimpleDocTemplate

ROOT = Path(__file__).resolve().parents[1]


def link(url, label, css=""):
    attr = f' class="{css}"' if css else ""
    return f'<a{attr} href="{escape(url, quote=True)}">{escape(str(label))}</a>'


def publication_list(entries):
    rows = []
    for paper in entries:
        links = paper.get("links", [])
        doi = next((item["url"] for item in links if item["label"] == "DOI"), "")
        target = doi or (links[0]["url"] if links else "")
        title = link(target, paper["title"]) if target else escape(paper["title"])
        citation = f'{escape(paper["venue"])} ({escape(str(paper["year"]))})'
        if doi:
            citation += " · " + link(doi, doi.rsplit("doi.org/", 1)[-1], "doi")
        rows.append(f'          <li>{title}<span class="venue">{citation}</span></li>')
    return "\n".join(rows)


def other_publications(section, heading, entries):
    if not entries:
        return ""
    parts = [f'<section aria-labelledby="{section}"><h2 id="{section}">{heading}</h2>']
    for paper in entries:
        links = paper.get("links", [])
        title = link(links[0]["url"], paper["title"], "paper-title") if links else escape(paper["title"])
        meta = f'{escape(paper["venue"])} · {escape(str(paper["year"]))}'
        parts.append(f'<p class="item">{title}<span class="venue">{meta}</span></p>')
    parts.append("</section>")
    return "\n".join(parts)


def positions(entries, include_body=False):
    lines = []
    for entry in entries:
        description = " " + escape(entry["description"]) if include_body and entry.get("description") else ""
        lines.append(f'<p class="item"><span class="inline-title">{escape(entry["title"])}</span> · {escape(entry["meta"])}.{description}</p>')
    return "\n        ".join(lines)


def render_html(data):
    profile = data["profile"]
    groups = data["publications"]
    summary = data["scholarMetrics"]
    service = data["service"]["reviews"]
    updated = data["updated"]
    profiles = (("Portfolio", "website"), ("Google Scholar", "scholar"), ("Web of Science", "webOfScience"),
                ("ORCID", "orcid"), ("GitHub", "github"))
    template = Template((ROOT / "scripts/cv-template.html").read_text(encoding="utf-8"))
    values = {
        "name": escape(profile["name"]),
        "role": f'{escape(profile["title"])} · {escape(profile["affiliation"])}',
        "advisor": escape(profile["advisor"]),
        "contact": f'{escape(profile["location"])} · {link("mailto:" + profile["email"], profile["email"])}',
        "profiles": "\n          ".join(link(profile[key], label) for label, key in profiles if profile.get(key)),
        "education": positions(data["education"]),
        "experience": positions(data["experience"], include_body=True),
        "metrics": escape(f'Google Scholar · {summary["citations"]} citations, h-index {summary["hIndex"]}, i10-index {summary["i10Index"]} · {summary["asOf"]}'),
        "journals": publication_list(groups.get("Journal Articles", [])),
        "conferences": publication_list(groups.get("Conference Papers", [])),
        "accepted": other_publications("accepted", "Accepted for publication", groups.get("Accepted Articles", [])),
        "preprint": other_publications("preprints", "Preprints", groups.get("Preprints", [])),
        "manuscripts": other_publications("manuscripts", "Manuscripts", groups.get("Manuscripts", [])),
        "reviews": link(service["url"], service["count"]) + ". " + escape(service["note"]),
        "review_journals": " · ".join(escape(journal.rsplit(" · ", 1)[0]) + " (" + escape(journal.rsplit(" · ", 1)[1]) + ")"
                                     if " · " in journal else escape(journal) for journal in service["items"]),
        "training": " · ".join(link(row["url"], row["label"]) if row["url"] else escape(row["label"]) for row in data["service"]["certifications"]),
        "updated": escape(updated), "date_iso": datetime.strptime(updated, "%B %d, %Y").date().isoformat()
    }
    return template.substitute(values)


def rich_text(el):
    """Translate the CV's small inline HTML vocabulary to ReportLab markup."""
    parts = [escape(el.text or "")]
    for child in el:
        value = rich_text(child)
        css = child.get("class", "")
        if child.tag == "a":
            value = f'<a href="{escape(child.get("href"), quote=True)}" color="#246653">{value}</a>'
        elif css == "inline-title":
            value = f"<b>{value}</b>"
        elif css == "venue":
            value = f'<br/><font size="9.5" color="#4d5e58">{value}</font>'
        elif child.tag in ("em", "i"):
            value = f"<i>{value}</i>"
        parts.extend((value, escape(child.tail or "")))
    return "".join(parts)


def render_pdf(document, target, data):
    # Vera ships with ReportLab; no host-specific fonts are needed to rebuild.
    for family, filename in (("Vera", "Vera.ttf"), ("Vera-Bold", "VeraBd.ttf"),
                             ("Vera-Italic", "VeraIt.ttf"), ("Vera-BoldItalic", "VeraBI.ttf")):
        pdfmetrics.registerFont(TTFont(family, filename))
    pdfmetrics.registerFontFamily("Vera", normal="Vera", bold="Vera-Bold", italic="Vera-Italic", boldItalic="Vera-BoldItalic")
    ink, muted, green = "#1c2926", "#4d5e58", "#246653"
    def style(name, font, size, leading, after=0, before=0, color=ink, **kwargs):
        return ParagraphStyle(name, fontName=font, fontSize=size, leading=leading, spaceAfter=after,
                              spaceBefore=before, textColor=colors.HexColor(color), **kwargs)
    styles = {
        "kicker": style("kicker","Vera-Bold",8.7,11,4,color=green),
        "name": style("name","Times-Roman",33,38,3),
        "role": style("role","Vera",10.5,14,4),
        "detail": style("detail","Vera",9.2,12.2,3,color=muted),
        "section": style("section","Times-Roman",18,21,5,10,keepWithNext=True),
        "heading": style("heading","Vera-Bold",10.6,13.7,1,2,keepWithNext=True),
        "body": style("body","Vera",10.1,13.8,5),
        "paper": style("paper","Vera-Bold",10.1,13.8,1,leftIndent=22,bulletFontName="Vera",
                       bulletFontSize=9,bulletColor=colors.HexColor(muted)),
        "venue": style("venue","Vera",9,12,7,color=muted,leftIndent=22),
        "running": style("running","Vera",9,12,4,color=muted),
    }
    def para(el, key):
        return Paragraph(rich_text(el), styles[key])
    def section_flow(section):
        items = []
        for block in section:
            if block.tag == "h2":
                items.append(para(block, "section"))
            elif block.tag == "ol":
                for index, li in enumerate(block.findall("li"), 1):
                    a = li.find("a")
                    title = (f'<a href="{escape(a.get("href"), quote=True)}">{rich_text(a)}</a>' if a is not None else escape(li.text or ""))
                    pub = Paragraph(title, styles["paper"], bulletText=f"{index:02d}")
                    items.append(KeepTogether([pub, para(li.find("span"), "venue")]))
            elif block.tag == "div":
                items.append(KeepTogether([para(c, "heading" if c.tag == "h3" else "body") for c in block]))
            else:
                items.append(para(block, "detail" if block.get("class")=="profile-strip" else "body"))
        return items
    story = []
    # The main element uses well-formed inline markup shared with the HTML output.
    main = ET.fromstring(document[document.index("<main>"):document.index("</main>") + len("</main>")])
    for idx, sheet in enumerate(main.findall("article")):
        if idx:
            story.append(PageBreak())
        header = sheet.find("header")
        if header.get("class") == "subhead":
            story.append(Paragraph(" · ".join(escape(c.text) for c in header), styles["running"]))
        else:
            for child in header:
                if child.get("class") == "links":
                    links = " · ".join(link(a.get("href"), a.text) for a in child.findall("a"))
                    story.append(Paragraph(links, styles["detail"]))
                else:
                    key = "name" if child.tag=="h1" else {"kicker":"kicker", "role":"role"}.get(child.get("class"),"detail")
                    story.append(para(child, key))
        for section in sheet.findall("section"):
            story.extend(section_flow(section))
    def footer(canvas, doc):
        w, _ = letter
        canvas.saveState()
        canvas.setStrokeColor(colors.HexColor("#c8d4cd"))
        canvas.line(49,37,w-49,37)
        canvas.setFillColor(colors.HexColor(muted))
        canvas.setFont("Vera",8.2)
        canvas.drawString(49,23,data["updated"])
        canvas.drawRightString(w-49,23,f"Academic CV · {doc.page}")
        canvas.restoreState()
    doc = SimpleDocTemplate(str(target),pagesize=letter,leftMargin=45,rightMargin=45,topMargin=36,
                            bottomMargin=48,title="Academic CV | " + data["profile"]["name"],
                            author=data["profile"]["name"],invariant=1)
    doc.build(story,onFirstPage=footer,onLaterPages=footer)


def main():
    source = (ROOT / "data/site-data.js").read_text(encoding="utf-8-sig")
    data = json.loads(source[source.index("{"):].strip().removesuffix(";"))
    page = render_html(data)
    with TemporaryDirectory(dir=ROOT) as directory:
        tmp = Path(directory)
        (tmp / "resume.html").write_text(page, encoding="utf-8")
        render_pdf(page, tmp / "cv.pdf", data)
        (ROOT / "assets").mkdir(exist_ok=True)
        (tmp / "resume.html").replace(ROOT / "resume.html")
        (tmp / "cv.pdf").replace(ROOT / "assets/Rahat_Academic_CV.pdf")


if __name__ == "__main__":
    main()

