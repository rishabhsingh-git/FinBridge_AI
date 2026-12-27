"""Render PDF pages to PNG bytes via PyMuPDF for vision input."""

from __future__ import annotations

import io
import logging

logger = logging.getLogger(__name__)


def render_pdf_to_images(pdf_bytes: bytes, max_pages: int = 3, zoom: float = 2.0) -> list[bytes]:
    """Render the first N pages of a PDF as PNG bytes.

    GPT-4o vision accepts images, not PDFs directly. We rasterize at 2x zoom
    for clean text rendering.
    """
    import fitz  # type: ignore

    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    out: list[bytes] = []
    try:
        for i, page in enumerate(doc):
            if i >= max_pages:
                break
            mat = fitz.Matrix(zoom, zoom)
            pix = page.get_pixmap(matrix=mat, alpha=False)
            buf = io.BytesIO()
            buf.write(pix.tobytes("png"))
            out.append(buf.getvalue())
    finally:
        doc.close()
    logger.info("rendered pdf pages", extra={"pages": len(out)})
    return out
