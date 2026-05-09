from html import escape

from ..models import Run


_PDF_CSS = """
@page { size: Letter; margin: 0.75in; }
body { font-family: 'Newsreader', 'Source Serif Pro', Georgia, serif; color: #14171c; }
h1 { font-family: 'Inter Tight', Helvetica, Arial, sans-serif; font-weight: 600;
     font-size: 22pt; letter-spacing: -0.01em; margin: 0 0 0.4em 0; }
.eyebrow { font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
           font-size: 9pt; letter-spacing: 0.12em; text-transform: uppercase;
           color: #6b7079; margin-bottom: 0.75em; }
.meta { font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
        font-size: 9pt; color: #6b7079; margin: 0 0 1.2em 0; }
.accent { display: inline-block; height: 8px; width: 24px; background: #d6e23a;
          margin-right: 8px; vertical-align: middle; }
ol { padding-left: 1.4em; }
li { margin: 0.45em 0; line-height: 1.5; }
.conf { color: #6b7079; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
        font-size: 8.5pt; margin-left: 0.5em; }
"""


class PDFUnavailableError(RuntimeError):
    pass


def render_summary_pdf(run: Run, claims: list) -> bytes:
    # Lazy import — WeasyPrint needs pango/cairo system libs that may be absent.
    try:
        from weasyprint import CSS, HTML  # type: ignore
    except (ImportError, OSError) as exc:
        raise PDFUnavailableError(
            "WeasyPrint system dependencies (pango, cairo) are not installed. "
            "Install them (e.g. `brew install pango cairo libffi`) and restart."
        ) from exc

    items = []
    for c in claims:
        items.append(
            f"<li>{escape(c.text)}<span class='conf'>· {int(c.confidence * 100)}% conf</span></li>"
        )
    summary_html = (
        f"<html><head><meta charset='utf-8'><title>Summary {escape(run.id)}</title></head>"
        "<body>"
        "<div class='eyebrow'><span class='accent'></span>Synapse · summary</div>"
        f"<h1>{escape(run.subject or 'Summary')}</h1>"
        f"<div class='meta'>RUN {escape(run.id)} · "
        f"OUTCOME {escape(run.outcome or '—')} · "
        f"SENTIMENT {escape(run.sentiment or '—')}</div>"
        f"<ol>{''.join(items)}</ol>"
        "</body></html>"
    )
    return HTML(string=summary_html).write_pdf(stylesheets=[CSS(string=_PDF_CSS)])
