"""Everything a student wants to see about their own progress, in one place."""

from collections import Counter

from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from ai.models import InterviewAnswer, ResumeScan
from jobs.matching import match_skills, split_skills
from jobs.models import Application, Job, SavedJob
from jobs.permissions import IsStudent
from .models import StudentProfile


READINESS_TIPS = {
    "resume": "Scan your resume and raise your ATS score.",
    "technical": "Learn the skills jobs ask for (see Skills worth learning).",
    "interview": "Practise mock interviews and aim for 70+ per answer.",
    "profile": "Complete every field in your profile.",
    "activity": "Apply to more jobs that match your skills.",
}


def readiness_score(stats, completeness, open_matches):
    """One number for 'how ready am I for placements', built from real data."""
    best = sorted(open_matches, reverse=True)[:3]
    parts = {
        "resume": stats["latest_ats_score"] or 0,
        "technical": round(sum(best) / len(best)) if best else 0,
        "interview": stats["avg_interview_score"] or 0,
        "profile": completeness,
        "activity": min(100, stats["applied"] * 20),
    }
    weights = {"resume": 0.25, "technical": 0.25, "interview": 0.25, "profile": 0.15, "activity": 0.10}
    score = round(sum(parts[k] * weights[k] for k in parts))
    labels = {"resume": "Resume", "technical": "Technical skills", "interview": "Interview",
              "profile": "Profile", "activity": "Applications"}
    weakest = min(parts, key=parts.get)
    level = ("Getting started" if score < 40 else "Building up" if score < 60
             else "Almost ready" if score < 80 else "Placement ready")
    return {
        "score": score,
        "level": level,
        "parts": [{"key": k, "label": labels[k], "score": parts[k]} for k in parts],
        "next_step": READINESS_TIPS[weakest],
    }


def build_overview(user):
    profile = StudentProfile.objects.filter(user=user).first()
    skills = split_skills(profile.skills) if profile else []

    applications = list(
        Application.objects.filter(user=user).select_related("job").order_by("-applied_at")
    )
    app_rows = []
    for a in applications:
        matched, missing, pct = match_skills(a.job.skill_list(), skills)
        app_rows.append(
            {
                "application_id": a.id,
                "job_id": a.job.id,
                "job_title": a.job.title,
                "company": a.job.company,
                "location": a.job.location,
                "status": a.status,
                "applied_at": a.applied_at,
                "updated_at": a.updated_at,
                "match_percentage": pct,
                "missing_skills": missing,
            }
        )

    resume_scans = list(ResumeScan.objects.filter(user=user).order_by("-created_at")[:8])
    answers = list(
        InterviewAnswer.objects.filter(user=user, score__isnull=False).order_by("-created_at")[:10]
    )
    interview_scores = [a.score for a in answers]

    # skills the student is missing most often, across the jobs they applied to
    # and the open jobs that already match at least one of their skills
    gaps = Counter()
    seen = set()
    open_jobs = list(Job.objects.filter(deadline__gte=timezone.localdate()))
    open_ids = {j.id for j in open_jobs}
    applied_ids = {a.job_id for a in applications}
    open_matches = []  # how well the student fits each open job
    for job in [a.job for a in applications] + open_jobs:
        if job.id in seen:
            continue
        seen.add(job.id)
        matched, missing, pct = match_skills(job.skill_list(), skills)
        if matched and job.id in open_ids:
            open_matches.append(pct)
        if matched or job.id in applied_ids:
            gaps.update(missing)

    count = lambda *statuses: sum(1 for a in applications if a.status in statuses)
    stats = {
        "applied": len(applications),
        "shortlisted": count("shortlisted", "offered"),
        "offers": count("offered"),
        "rejected": count("rejected"),
        "saved": SavedJob.objects.filter(user=user).count(),
        "interview_answers": len(answers),
        "avg_interview_score": round(sum(interview_scores) / len(interview_scores))
        if interview_scores
        else None,
        "resume_scans": len(resume_scans),
        "latest_ats_score": resume_scans[0].ats_score if resume_scans else None,
    }

    fields = ["college", "course", "skills", "graduation_year"]
    filled = sum(1 for f in fields if profile and getattr(profile, f))
    completeness = round(
        filled / len(fields) * 50
        + (20 if resume_scans else 0)
        + (15 if answers else 0)
        + (15 if applications else 0)
    )

    return {
        "readiness": readiness_score(stats, completeness, open_matches),
        "username": user.username,
        "profile": {
            "exists": profile is not None,
            "college": profile.college if profile else "",
            "course": profile.course if profile else "",
            "skills": skills,
            "graduation_year": profile.graduation_year if profile else None,
            "completeness": completeness,
        },
        "stats": stats,
        "applications": app_rows,
        "resume_scores": [
            {"score": s.ats_score, "at": s.created_at} for s in reversed(resume_scans)
        ],
        "interview_scores": [
            {"score": a.score, "at": a.created_at} for a in reversed(answers)
        ],
        "skill_gaps": [{"skill": s, "jobs": n} for s, n in gaps.most_common(8)],
    }


@api_view(["GET"])
@permission_classes([IsStudent])
def student_overview(request):
    return Response(build_overview(request.user))
