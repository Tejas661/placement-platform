import logging

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def json_exception_handler(exc, context):
    """Normal API errors are handled by DRF. Anything unexpected becomes a clean
    JSON error (not an HTML page), and the full traceback is written to the
    server log."""
    response = exception_handler(exc, context)
    if response is not None:
        return response

    view = context.get("view")
    logger.error(
        "Unhandled error in %s", view.__class__.__name__, exc_info=exc
    )
    return Response(
        {"error": "Something went wrong on the server. Please try again."},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
