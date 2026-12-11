"""Interview proctoring. The browser reports what happens; the SERVER counts the
strikes and decides when to terminate, so a student cannot just edit the page
to reset the counter."""

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from jobs.models import Application, Job
from jobs.permissions import IsRecruiter, IsStudent
from .models import ProctorEvent, ProctorSession
from .utils import get_job_or_404

MAX_WARNINGS = 2  # warnings allowed; the violation after the last warning ends the interview
MAX_EVENTS = 200

# these add a strike
STRIKE_EVENTS = {
    "left_window": "Left the interview window or tab",
    "fullscreen_exit": "Exited full-screen mode",
    "paste": "Tried to paste text",
    "no_face": "Face not visible to the camera",
    "multiple_faces": "More than one person seen by the camera",
    "camera_off": "Turned the camera off",
}
# these are only written in the report
NOTE_EVENTS = {
    "copy": "Copied text",
    "context_menu": "Opened the right-click menu",
    "offline": "Lost internet connection",
    "monitor_off": "AI face check was not running (it could not load)",
}
EVENT_LABELS = {**STRIKE_EVENTS, **NOTE_EVENTS}


def error(message, code=status.HTTP_400_BAD_REQUEST):
    return Response({"error": message}, status=code)


def serialize_session(session):
    return {
        "session_id": session.id,
        "status": session.status,
        "strikes": session.strikes,
        "max_strikes": MAX_WARNINGS,
        "termination_reason": session.termination_reason,
        "started_at": session.started_at,
        "ended_at": session.ended_at,
        "events": [
            {
                "type": e.event_type,
                "label": EVENT_LABELS.get(e.event_type, e.event_type),
                "detail": e.detail,
                "counted": e.counted,
                "at": e.created_at,
            }
            for e in session.events.all()
        ],
    }


@api_view(["POST"])
@permission_classes([IsStudent])
def start_session(request):
    job = get_job_or_404(request.data.get("job_id"))

    if not Application.objects.filter(user=request.user, job=job).exists():
        return error("Apply for this job before taking its interview")

    if ProctorSession.objects.filter(
        user=request.user, job=job, status__in=["completed", "terminated"]
    ).exists():
        return error("You have already taken the interview for this job")

    # a half-finished earlier attempt (closed tab, crash) is marked abandoned
    ProctorSession.objects.filter(user=request.user, job=job, status="active").update(
        status="abandoned", ended_at=timezone.now()
    )

    session = ProctorSession.objects.create(user=request.user, job=job)
    return Response(
        {**serialize_session(session), "job_title": job.title, "company": job.company},
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([IsStudent])
def log_event(request, session_id):
    session = get_object_or_404(ProctorSession, id=session_id, user=request.user)

    if session.status != "active":
        return Response(
            {"status": session.status, "strikes": session.strikes,
             "max_strikes": MAX_WARNINGS, "message": "This interview has ended."}
        )

    event_type = request.data.get("type")
    if event_type not in EVENT_LABELS:
        return error("Unknown event type")
    if session.events.count() >= MAX_EVENTS:
        return error("Too many events for this session")

    counted = event_type in STRIKE_EVENTS
    ProctorEvent.objects.create(
        session=session,
        event_type=event_type,
        detail=str(request.data.get("detail", ""))[:200],
        counted=counted,
    )

    message = ""
    if counted:
        session.strikes += 1
        label = EVENT_LABELS[event_type]
        if session.strikes > MAX_WARNINGS:
            session.status = "terminated"
            session.ended_at = timezone.now()
            session.termination_reason = (
                f"Terminated after {MAX_WARNINGS} warnings. Last: {label}"
            )
            message = "Your interview has been terminated."
        elif session.strikes == MAX_WARNINGS:
            message = (
                f"Final warning ({session.strikes} of {MAX_WARNINGS}): {label.lower()}. "
                "The next violation will end the interview."
            )
        else:
            message = (
                f"Warning {session.strikes} of {MAX_WARNINGS}: {label.lower()}. "
                f"{MAX_WARNINGS - session.strikes} more warning, then the next violation "
                "ends the interview."
            )
        session.save()

    return Response(
        {
            "status": session.status,
            "strikes": session.strikes,
            "max_strikes": MAX_WARNINGS,
            "counted": counted,
            "message": message,
        }
    )


@api_view(["POST"])
@permission_classes([IsStudent])
def finish_session(request, session_id):
    session = get_object_or_404(ProctorSession, id=session_id, user=request.user)
    if session.status == "active":
        session.status = "completed"
        session.ended_at = timezone.now()
        session.save()
    return Response(serialize_session(session))


@api_view(["GET"])
@permission_classes([IsRecruiter])
def job_sessions(request, job_id):
    """Integrity reports for one of the recruiter's own jobs."""
    job = get_object_or_404(Job, id=job_id, owner=request.user)
    sessions = job.proctor_sessions.select_related("user").prefetch_related("events")
    return Response(
        [{"username": s.user.username, **serialize_session(s)} for s in sessions]
    )
