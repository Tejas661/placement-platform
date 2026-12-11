from django.urls import path

from . import proctor
from .assistant import assistant
from .coach import career_coach
from .cover_letter import cover_letter
from .follow_up import follow_up
from .job_fit import job_fit
from .report import interview_report
from .resume_doctor import resume_doctor
from .code_review import review_code, code_review_history
from .interviewer import next_question
from .recruiter import job_draft, job_check, shortlist, interview_kit, draft_message, insights
from .prep_kit import prep_kit, follow_up_email
from .roadmap import current_roadmap, create_roadmap, toggle_task, reset_roadmap
from .questions import generate_questions, list_domains
from .studio import resume_studio
from .views import (
    analyze_resume,
    evaluate_answer,
    interview_history,
    observe_answer,
    resume_history,
)

urlpatterns = [
    path("analyze-resume/", analyze_resume),
    path("resume-history/", resume_history),
    path("evaluate-answer/", evaluate_answer),
    path("interview-history/", interview_history),
    path("observe-answer/", observe_answer),
    path("assistant/", assistant),
    path("resume-studio/", resume_studio),
    path("coach/", career_coach),
    path("cover-letter/", cover_letter),
    path("job-fit/", job_fit),
    path("follow-up/", follow_up),
    path("interview-report/", interview_report),
    path("interview/next/", next_question),
    path("prep-kit/", prep_kit),
    path("application-email/", follow_up_email),
    path("recruiter/job-draft/", job_draft),
    path("recruiter/job-check/", job_check),
    path("recruiter/jobs/<int:job_id>/shortlist/", shortlist),
    path("recruiter/jobs/<int:job_id>/insights/", insights),
    path("recruiter/applications/<int:application_id>/interview-kit/", interview_kit),
    path("recruiter/applications/<int:application_id>/message/", draft_message),
    path("resume-doctor/", resume_doctor),
    path("code-review/", review_code),
    path("code-review/history/", code_review_history),
    path("roadmap/", current_roadmap),
    path("roadmap/create/", create_roadmap),
    path("roadmap/reset/", reset_roadmap),
    path("roadmap/tasks/<int:task_id>/", toggle_task),
    path("domains/", list_domains),
    path("questions/", generate_questions),
    path("proctor/start/", proctor.start_session),
    path("proctor/<int:session_id>/event/", proctor.log_event),
    path("proctor/<int:session_id>/finish/", proctor.finish_session),
    path("proctor/job/<int:job_id>/", proctor.job_sessions),
]
