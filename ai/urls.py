from django.urls import path
from .views import analyze_resume, evaluate_answer

urlpatterns = [
    path("analyze-resume/", analyze_resume),
    path("evaluate-answer/", evaluate_answer),
]