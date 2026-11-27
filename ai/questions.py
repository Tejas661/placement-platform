"""Interview questions by domain (or from a job). Gemini writes fresh questions;
if it is unavailable we fall back to a built-in bank so the interview still works."""

import json
import logging

from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, throttle_classes
from rest_framework.response import Response

from jobs.models import Job
from .gemini import call_gemini_json
from .views import AiThrottle

logger = logging.getLogger(__name__)

LEVELS = ("fresher", "intermediate", "experienced")

DOMAINS = {
    "software": {"label": "Software Development", "icon": "💻", "questions": [
        "Tell me about yourself and the kind of software you enjoy building.",
        "Explain the difference between a process and a thread.",
        "What is the difference between an array and a linked list? When would you pick each?",
        "How would you design a URL shortener? Walk me through your approach.",
        "Describe a bug that took you a long time to fix. How did you find it?",
        "What is a REST API, and how is it different from GraphQL?",
    ]},
    "data_ai": {"label": "Data Science & AI", "icon": "📊", "questions": [
        "Tell me about a data or machine learning project you are proud of.",
        "What is overfitting, and how do you prevent it?",
        "Explain the difference between precision and recall with an example.",
        "How do you handle missing values and outliers in a dataset?",
        "When would you choose a decision tree over logistic regression?",
        "How would you explain a model's result to a non-technical manager?",
    ]},
    "web": {"label": "Web & Frontend", "icon": "🌐", "questions": [
        "Tell me about a website or web app you built and what you learned from it.",
        "Explain how the CSS box model works.",
        "What is the difference between let, const and var in JavaScript?",
        "How does React decide when to re-render a component?",
        "How would you make a web page load faster?",
        "What makes a website accessible, and how do you test for it?",
    ]},
    "hr": {"label": "HR & Behavioral", "icon": "🤝", "questions": [
        "Tell me about yourself.",
        "What are your biggest strengths and one weakness you are working on?",
        "Describe a time you worked in a team and faced a disagreement.",
        "Tell me about a time you failed and what you learned.",
        "Why do you want to join our company?",
        "Where do you see yourself in five years?",
    ]},
    "marketing": {"label": "Marketing & Sales", "icon": "📣", "questions": [
        "Tell me about a campaign or pitch you are proud of.",
        "How would you find and reach customers for a new product?",
        "Which metrics tell you a marketing campaign is working?",
        "How do you handle a customer who says no?",
        "Explain the difference between B2B and B2C marketing.",
        "How would you sell this pen to me?",
    ]},
    "finance": {"label": "Finance & Accounting", "icon": "💰", "questions": [
        "Tell me why you chose a career in finance.",
        "Explain the three main financial statements and how they connect.",
        "What is the difference between cash flow and profit?",
        "How would you value a small company?",
        "What happens to the balance sheet when a company buys a machine on credit?",
        "How do you make sure your numbers are accurate before sharing them?",
    ]},
}

PROMPT = """Write {count} interview questions for a candidate applying in: {label}.
Candidate level: {level}.{skills}

Rules:
- About 70% technical or domain questions, about 30% behavioral or situational.
- Order them from easier to harder.
- Each question is self-contained, one or two sentences, no numbering.
- Suit the level: simple fundamentals for fresher, real project experience and
  trade-offs for experienced.

Reply with JSON only: {{"questions": ["...", "..."]}}"""


def parse_questions(raw):
    items = json.loads(raw)["questions"]
    questions = [str(q).strip()[:300] for q in items if str(q).strip()][:10]
    if len(questions) < 3:
        raise ValueError("too few questions")
    return questions


def questions_from_skills(skills, count):
    templates = [
        "Explain {s} and describe where you have used it.",
        "What common mistakes do people make with {s}, and how do you avoid them?",
        "Walk me through a problem you solved using {s}.",
    ]
    questions = ["Tell me about yourself and why this role interests you."]
    for i in range(count - 1):
        questions.append(templates[i % 3].format(s=skills[i % len(skills)]))
    return questions


@api_view(["GET"])
def list_domains(request):
    return Response(
        [{"key": k, "label": d["label"], "icon": d["icon"]} for k, d in DOMAINS.items()]
    )


@api_view(["POST"])
@throttle_classes([AiThrottle])
def generate_questions(request):
    level = request.data.get("level", "fresher")
    if level not in LEVELS:
        return Response({"error": "Unknown level"}, status=status.HTTP_400_BAD_REQUEST)
    try:
        count = max(3, min(10, int(request.data.get("count", 6))))
    except (TypeError, ValueError):
        return Response({"error": "Invalid count"}, status=status.HTTP_400_BAD_REQUEST)

    skills = []
    domain_key = request.data.get("domain")
    if request.data.get("job_id"):
        job = get_object_or_404(Job, id=request.data["job_id"])
        label, skills = job.title, job.skill_list()
    elif domain_key in DOMAINS:
        label = DOMAINS[domain_key]["label"]
    else:
        return Response(
            {"error": "Choose a domain or a job"}, status=status.HTTP_400_BAD_REQUEST
        )

    questions, source = None, "bank"
    if settings.GEMINI_API_KEY:
        skill_line = f"\nThey must be about these skills: {', '.join(skills)}." if skills else ""
        try:
            raw = call_gemini_json(
                PROMPT.format(count=count, label=label, level=level, skills=skill_line)
            )
            questions, source = parse_questions(raw), "ai"
        except Exception:
            logger.exception("Question generation failed, using the built-in bank")

    if not questions:
        if skills:
            questions = questions_from_skills(skills, count)
        else:
            bank = DOMAINS.get(domain_key, DOMAINS["hr"])["questions"]
            questions = bank[:count]

    return Response(
        {"questions": questions, "source": source, "label": label, "level": level}
    )
