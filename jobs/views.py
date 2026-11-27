from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from accounts.models import StudentProfile
from ai.models import ProctorSession
from .matching import match_skills, split_skills
from .models import Application, Job, SavedJob
from .permissions import IsRecruiter, IsStudent, user_role
from .serializers import JobSerializer


def error(message, code=status.HTTP_400_BAD_REQUEST):
    return Response({"error": message}, status=code)


def first_error(errors):
    for value in errors.values():
        if isinstance(value, (list, tuple)) and value:
            return str(value[0])
        return str(value)
    return "Invalid data"


def own_job_or_404(request, job_id):
    """A recruiter can only touch jobs they posted."""
    return get_object_or_404(Job, id=job_id, owner=request.user)


# ------------------------------------------------------------------
# Jobs (public listing, recruiter management)
# ------------------------------------------------------------------

@api_view(["GET"])
@permission_classes([AllowAny])
def get_jobs(request):
    """Public list. Optional filters: q, location, job_type, work_mode,
    include_expired=1. If a student is logged in, each job also carries
    `applied` and `saved`."""
    jobs = Job.objects.all()

    if request.query_params.get("include_expired") != "1":
        jobs = jobs.filter(deadline__gte=timezone.localdate())

    q = request.query_params.get("q", "").strip()
    if q:
        jobs = jobs.filter(
            Q(title__icontains=q)
            | Q(company__icontains=q)
            | Q(required_skills__icontains=q)
        )

    for field in ("location", "job_type", "work_mode"):
        value = request.query_params.get(field)
        if value and value != "All":
            jobs = jobs.filter(**{field: value})

    data = JobSerializer(jobs, many=True).data

    if request.user.is_authenticated:
        applied_ids = set(
            Application.objects.filter(user=request.user).values_list("job_id", flat=True)
        )
        saved_ids = set(
            SavedJob.objects.filter(user=request.user).values_list("job_id", flat=True)
        )
        for item in data:
            item["applied"] = item["id"] in applied_ids
            item["saved"] = item["id"] in saved_ids

    return Response(data)


@api_view(["POST"])
@permission_classes([IsRecruiter])
def create_job(request):
    serializer = JobSerializer(data=request.data)
    if not serializer.is_valid():
        return error(first_error(serializer.errors))

    job = serializer.save(owner=request.user)
    return Response(
        {"message": "Job created successfully", "job_id": job.id},
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
@permission_classes([IsRecruiter])
def my_jobs(request):
    """Jobs posted by this recruiter, with applicant counts."""
    jobs = (
        Job.objects.filter(owner=request.user)
        .annotate(applicant_count=Count("application"))
        .order_by("-created_at")
    )
    data = []
    for job in jobs:
        item = JobSerializer(job).data
        item["applicant_count"] = job.applicant_count
        data.append(item)
    return Response(data)


@api_view(["PUT"])
@permission_classes([IsRecruiter])
def update_job(request, job_id):
    job = own_job_or_404(request, job_id)
    serializer = JobSerializer(job, data=request.data, partial=True)
    if not serializer.is_valid():
        return error(first_error(serializer.errors))
    serializer.save()
    return Response({"message": "Job updated successfully"})


@api_view(["DELETE"])
@permission_classes([IsRecruiter])
def delete_job(request, job_id):
    own_job_or_404(request, job_id).delete()
    return Response({"message": "Job deleted successfully"})


@api_view(["GET"])
@permission_classes([IsRecruiter])
def job_applicants(request, job_id):
    job = own_job_or_404(request, job_id)
    required = job.skill_list()

    applications = (
        Application.objects.filter(job=job)
        .select_related("user", "user__studentprofile")
        .order_by("-applied_at")
    )

    # latest interview integrity report per student for this job
    sessions = {}
    for session in (
        ProctorSession.objects.filter(job=job).prefetch_related("events").order_by("started_at")
    ):
        sessions[session.user_id] = session

    data = []
    for application in applications:
        profile = StudentProfile.objects.filter(user=application.user).first()
        skills = split_skills(profile.skills) if profile else []
        matched, missing, percentage = match_skills(required, skills)

        session = sessions.get(application.user_id)
        integrity = None
        if session:
            integrity = {
                "status": session.status,
                "strikes": session.strikes,
                "termination_reason": session.termination_reason,
                "events": [
                    {"type": e.event_type, "detail": e.detail,
                     "counted": e.counted, "at": e.created_at}
                    for e in session.events.all()
                ],
            }

        data.append(
            {
                "application_id": application.id,
                "username": application.user.username,
                "job": job.title,
                "status": application.status,
                "applied_at": application.applied_at,
                "college": profile.college if profile else None,
                "course": profile.course if profile else None,
                "graduation_year": profile.graduation_year if profile else None,
                "skills": skills,
                "matched_skills": matched,
                "missing_skills": missing,
                "match_percentage": percentage,
                "integrity": integrity,
            }
        )

    data.sort(key=lambda row: row["match_percentage"], reverse=True)
    return Response(data)


@api_view(["PATCH", "PUT"])
@permission_classes([IsRecruiter])
def update_application_status(request, application_id):
    application = get_object_or_404(
        Application, id=application_id, job__owner=request.user
    )
    new_status = request.data.get("status")
    allowed = [choice[0] for choice in Application.STATUS_CHOICES]

    if new_status not in allowed:
        return error(f"Status must be one of: {', '.join(allowed)}")

    application.status = new_status
    application.save(update_fields=["status", "updated_at"])
    return Response(
        {
            "message": "Status updated",
            "application_id": application.id,
            "status": application.status,
        }
    )


# ------------------------------------------------------------------
# Student side
# ------------------------------------------------------------------

@api_view(["POST", "DELETE"])
@permission_classes([IsStudent])
def apply_job(request, job_id):
    """POST = apply, DELETE = withdraw (only while still 'applied')."""
    job = get_object_or_404(Job, id=job_id)

    if request.method == "DELETE":
        application = get_object_or_404(Application, user=request.user, job=job)
        if application.status != "applied":
            return error("You can only withdraw an application that is still pending")
        application.delete()
        return Response({"message": "Application withdrawn"})

    if job.is_expired:
        return error("The deadline for this job has passed")

    _, created = Application.objects.get_or_create(user=request.user, job=job)
    if not created:
        return error("You have already applied for this job")

    return Response(
        {"message": "Applied successfully", "job": job.title},
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
@permission_classes([IsStudent])
def my_applications(request):
    applications = (
        Application.objects.filter(user=request.user)
        .select_related("job")
        .order_by("-applied_at")
    )
    return Response(
        [
            {
                "application_id": a.id,
                "job_id": a.job.id,
                "job_title": a.job.title,
                "company": a.job.company,
                "location": a.job.location,
                "status": a.status,
                "status_label": a.get_status_display(),
                "applied_at": a.applied_at,
                "updated_at": a.updated_at,
            }
            for a in applications
        ]
    )


@api_view(["GET"])
@permission_classes([IsStudent])
def recommended_jobs(request):
    profile = StudentProfile.objects.filter(user=request.user).first()
    if not profile:
        return error("Complete your profile to get job recommendations", 404)

    student_skills = split_skills(profile.skills)
    applied_ids = set(
        Application.objects.filter(user=request.user).values_list("job_id", flat=True)
    )

    recommendations = []
    for job in Job.objects.filter(deadline__gte=timezone.localdate()):
        required = job.skill_list()
        matched, missing, percentage = match_skills(required, student_skills)

        if matched:
            recommendations.append(
                {
                    "job_id": job.id,
                    "title": job.title,
                    "company": job.company,
                    "location": job.location,
                    "deadline": job.deadline,
                    "matched_skills": matched,
                    "missing_skills": missing,
                    "match_count": len(matched),
                    "match_percentage": percentage,
                    "applied": job.id in applied_ids,
                }
            )

    recommendations.sort(key=lambda r: r["match_percentage"], reverse=True)
    return Response(recommendations)


@api_view(["POST", "DELETE"])
@permission_classes([IsStudent])
def save_job(request, job_id):
    """POST = bookmark, DELETE = remove bookmark."""
    job = get_object_or_404(Job, id=job_id)

    if request.method == "DELETE":
        SavedJob.objects.filter(user=request.user, job=job).delete()
        return Response({"message": "Removed from saved jobs", "saved": False})

    SavedJob.objects.get_or_create(user=request.user, job=job)
    return Response({"message": "Job saved", "saved": True}, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsStudent])
def saved_jobs(request):
    saved = SavedJob.objects.filter(user=request.user).select_related("job")
    data = []
    for item in saved:
        job = JobSerializer(item.job).data
        job["saved_at"] = item.saved_at
        data.append(job)
    return Response(data)


# ------------------------------------------------------------------
# Dashboard numbers
# ------------------------------------------------------------------

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def stats(request):
    role = user_role(request.user)

    if role == "recruiter":
        applications = Application.objects.filter(job__owner=request.user)
        return Response(
            {
                "role": role,
                "jobs_posted": Job.objects.filter(owner=request.user).count(),
                "total_applicants": applications.count(),
                "shortlisted": applications.filter(status="shortlisted").count(),
                "offers": applications.filter(status="offered").count(),
            }
        )

    applications = Application.objects.filter(user=request.user)

    # which step of the journey the student has reached (0..3)
    stage = 0
    if applications.exists():
        stage = 1
    if applications.filter(status__in=["shortlisted", "offered"]).exists():
        stage = 2
    if applications.filter(status="offered").exists():
        stage = 3

    return Response(
        {
            "role": role,
            "jobs_available": Job.objects.filter(
                deadline__gte=timezone.localdate()
            ).count(),
            "applied": applications.count(),
            "shortlisted": applications.filter(
                status__in=["shortlisted", "offered"]
            ).count(),
            "offers": applications.filter(status="offered").count(),
            "saved": SavedJob.objects.filter(user=request.user).count(),
            "journey_stage": stage,
        }
    )
