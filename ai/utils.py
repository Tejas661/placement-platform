from django.http import Http404

from jobs.models import Job


def get_job_or_404(raw_id):
    """Look up a job from user input. A missing, non-numeric or unknown id gives
    a clean 404 instead of a 500 server error."""
    try:
        job_id = int(str(raw_id).strip())
    except (TypeError, ValueError):
        raise Http404("Invalid job id")
    try:
        return Job.objects.get(id=job_id)
    except Job.DoesNotExist:
        raise Http404("No Job matches the given query.")


def clean_list(value, limit, size=300):
    """Turn whatever the AI sent into a short list of trimmed, non-empty strings."""
    value = value if isinstance(value, list) else [value]
    return [str(v).strip()[:size] for v in value if v is not None and str(v).strip()][:limit]
