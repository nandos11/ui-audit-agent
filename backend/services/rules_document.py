import html
import io
import re
import zipfile
from pathlib import Path
from typing import Iterable


class RulesDocumentError(ValueError):
    pass


def parse_rules_document(file_path: str) -> str:
    path = Path(file_path)
    if path.suffix.lower() != ".docx":
        raise RulesDocumentError(
            "Rules must be uploaded as a .docx Word document. Download the template and add your criteria."
        )

    try:
        with zipfile.ZipFile(path) as document:
            xml = document.read("word/document.xml").decode("utf-8")
    except (zipfile.BadZipFile, KeyError, UnicodeDecodeError) as exc:
        raise RulesDocumentError("The uploaded Word rules document could not be read.") from exc

    xml = re.sub(r"</w:p>", "\n", xml)
    xml = re.sub(r"<w:tab[^>]*/>", "\t", xml)
    text = re.sub(r"<[^>]+>", "", xml)
    text = html.unescape(text)
    lines = [line.strip() for line in text.splitlines() if line.strip()]

    if not lines:
        raise RulesDocumentError("The uploaded Word rules document does not contain any readable rules.")

    return "\n".join(lines)[:20_000]


def build_rules_template() -> bytes:
    paragraphs = [
        ("UI Audit Rules Template", "Title"),
        ("Document information", "Heading1"),
        ("Project or product: [Enter name]", None),
        ("Rules owner: [Enter team or person]", None),
        ("Version: [Enter version]", None),
        ("Last updated: [YYYY-MM-DD]", None),
        ("How to use this template", "Heading1"),
        (
            "Keep each rule specific and testable. Include a priority and explain what evidence should be checked on the screen.",
            None,
        ),
        ("Audit rules", "Heading1"),
        ("Rule ID: UX-001", "Heading2"),
        ("Category: Navigation", None),
        ("Priority: High", None),
        ("Rule: The primary navigation must clearly show the user's current location.", None),
        ("Pass criteria: One navigation item has a visible and accessible active state.", None),
        ("Failure example: All navigation items use the same visual treatment.", None),
        ("Recommendation guidance: Add an active state with text, color, and/or indicator.", None),
        ("Rule ID: A11Y-001", "Heading2"),
        ("Category: Accessibility", None),
        ("Priority: High", None),
        ("Rule: Text and interactive controls must meet WCAG contrast requirements.", None),
        ("Pass criteria: Normal text reaches 4.5:1 and large text reaches 3:1 contrast.", None),
        ("Failure example: Light gray body text on a white background.", None),
        ("Recommendation guidance: Adjust foreground or background color tokens.", None),
        ("Add more rules", "Heading1"),
        ("Duplicate the fields below for every additional rule.", None),
        ("Rule ID: [CATEGORY-000]", "Heading2"),
        ("Category: [Accessibility / Layout / Typography / Navigation / Other]", None),
        ("Priority: [High / Medium / Low]", None),
        ("Rule: [Write one clear, testable requirement]", None),
        ("Pass criteria: [Describe what passing looks like]", None),
        ("Failure example: [Optional example]", None),
        ("Recommendation guidance: [Optional preferred remediation]", None),
    ]
    document_xml = _document_xml(paragraphs)

    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(
            "[Content_Types].xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>""",
        )
        archive.writestr(
            "_rels/.rels",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>""",
        )
        archive.writestr(
            "word/_rels/document.xml.rels",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>""",
        )
        archive.writestr("word/document.xml", document_xml)
        archive.writestr("word/styles.xml", _styles_xml())

    return output.getvalue()


def _document_xml(paragraphs: Iterable[tuple[str, str | None]]) -> str:
    body = []
    for text, style in paragraphs:
        style_xml = f'<w:pPr><w:pStyle w:val="{style}"/></w:pPr>' if style else ""
        body.append(
            f"<w:p>{style_xml}<w:r><w:t>{html.escape(text)}</w:t></w:r></w:p>"
        )
    return (
        """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>"""
        + "".join(body)
        + '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>'
    )


def _styles_xml() -> str:
    return """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="22"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>
</w:styles>"""
