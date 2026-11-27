import logging

from pypdf import PdfReader

logger = logging.getLogger(__name__)


class ResumeReadError(Exception):
    pass


def clean_text(text):
    """PDF text can contain null bytes or broken characters that make the
    JSON response fail. Replace them."""
    text = text.replace("\x00", "")
    return text.encode("utf-8", "replace").decode("utf-8")


def extract_text_from_pdf(file):
    """Read the text out of an uploaded PDF. Uses pypdf, which is pure Python
    (no DLLs), so it also works on locked-down Windows machines."""
    if file.read(4) != b"%PDF":
        raise ResumeReadError("This file is not a valid PDF.")
    file.seek(0)

    try:
        reader = PdfReader(file)

        if reader.is_encrypted and not reader.decrypt(""):
            raise ResumeReadError("This PDF is password protected.")

        parts = []
        for page in reader.pages:
            try:
                parts.append(page.extract_text() or "")
            except Exception:  # one odd page must not break the whole resume
                logger.warning("Skipping an unreadable PDF page", exc_info=True)
    except ResumeReadError:
        raise
    except Exception:  # PDF libraries raise many different errors
        logger.exception("Could not read the PDF")
        raise ResumeReadError("Could not open this PDF. It may be damaged.")

    return clean_text("\n".join(parts))
