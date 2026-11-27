
from pypdf.errors import PdfReadError


class ResumeReadError(Exception):
    pass


def extract_text_from_pdf(file):
    """Read the text out of an uploaded PDF. Uses pypdf, which is pure Python
    (no DLLs), so it also works on locked-down Windows machines."""
    if file.read(4) != b"%PDF":
        raise ResumeReadError("This file is not a valid PDF.")
    file.seek(0)

    try:
        reader = PdfReader(file)

        if reader.is_encrypted:
            # many PDFs are 'encrypted' with an empty password; try that first
            if not reader.decrypt(""):
                raise ResumeReadError("This PDF is password protected.")

        parts = [(page.extract_text() or "") for page in reader.pages]
    except ResumeReadError:
        raise
    except (PdfReadError, ValueError, KeyError, OSError):
        raise ResumeReadError("Could not open this PDF. It may be damaged.")

    return "\n".join(parts)