from django.urls import path

from . import proctor
from .assistant import assistant
from .coach import career_coach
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
    path("domains/", list_domains),
    path("questions/", generate_questions),
    path("proctor/start/", proctor.start_session),
    path("proctor/<int:session_id>/event/", proctor.log_event),
    path("proctor/<int:session_id>/finish/", proctor.finish_session),
    path("proctor/job/<int:job_id>/", proctor.job_sessions),
]
