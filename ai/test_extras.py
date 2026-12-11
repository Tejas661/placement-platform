import json
from datetime import date, timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from accounts.models import StudentProfile, UserRole
from jobs.models import Job

from .models import InterviewAnswer, ResumeScan


def make_student(name="stu"):
    u = User.objects.create_user(name, password="Str0ng-pass-123")
    UserRole.objects.create(user=u, role="student")
    return u


class JobFitTests(APITestCase):
    URL = "/api/ai/job-fit/"

    def setUp(self):
        self.user = make_student()
        StudentProfile.objects.create(user=self.user, college="C", course="CS",
                                      skills="Python, SQL", graduation_year=2027)
        self.job = Job.objects.create(title="Dev", company="Acme", location="X", description="d",
                                      required_skills="python, sql, docker, aws", salary="1",
                                      deadline=date.today() + timedelta(days=5))
        self.client.force_authenticate(self.user)

    def test_numbers_and_rule_roadmap_without_ai(self):
        ResumeScan.objects.create(user=self.user, ats_score=64)
        InterviewAnswer.objects.create(user=self.user, question="q", answer="a", score=70)
        with self.settings(GEMINI_API_KEY=None):
            res = self.client.post(self.URL, {"job_id": self.job.id})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["match_percentage"], 50.0)
        self.assertEqual(res.data["missing_skills"], ["docker", "aws"])
        self.assertEqual(res.data["verdict"]["level"], "possible")
        self.assertEqual(res.data["ats_score"], 64)
        self.assertEqual(res.data["avg_interview_score"], 70)
        self.assertEqual([r["skill"] for r in res.data["roadmap"]], ["docker", "aws"])
        self.assertEqual(res.data["source"], "rules")

    def test_ai_roadmap_only_keeps_real_missing_skills(self):
        fake = json.dumps({"headline": "Good chance", "resume_tip": "Show a Docker project",
                           "roadmap": [{"skill": "Docker", "learn": "l", "project": "p", "hours": 999},
                                       {"skill": "python", "learn": "x", "project": "y", "hours": 2},
                                       {"skill": "Kubernetes", "learn": "x", "project": "y", "hours": 2}]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.job_fit.call_gemini_json", return_value=fake):
            res = self.client.post(self.URL, {"job_id": self.job.id})
        self.assertEqual(res.data["source"], "ai")
        self.assertEqual([r["skill"] for r in res.data["roadmap"]], ["docker"])
        self.assertEqual(res.data["roadmap"][0]["hours"], 80)

    def test_ai_failure_falls_back(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.job_fit.call_gemini_json", side_effect=RuntimeError("x")):
            res = self.client.post(self.URL, {"job_id": self.job.id})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["source"], "rules")

    def test_full_match_skips_ai(self):
        self.job.required_skills = "python, sql"
        self.job.save()
        with self.settings(GEMINI_API_KEY="k"), patch("ai.job_fit.call_gemini_json") as m:
            res = self.client.post(self.URL, {"job_id": self.job.id})
        m.assert_not_called()
        self.assertEqual(res.data["verdict"]["level"], "strong")
        self.assertEqual(res.data["roadmap"], [])

    def test_bad_ids_and_roles(self):
        self.assertEqual(self.client.post(self.URL, {"job_id": "abc"}, format="json").status_code, 404)
        boss = User.objects.create_user("boss", password="Str0ng-pass-123")
        UserRole.objects.create(user=boss, role="recruiter")
        self.client.force_authenticate(boss)
        self.assertEqual(self.client.post(self.URL, {"job_id": self.job.id}).status_code, 403)


class FollowUpTests(APITestCase):
    URL = "/api/ai/follow-up/"

    def setUp(self):
        self.client.force_authenticate(make_student())

    def test_validation(self):
        self.assertEqual(self.client.post(self.URL, {"question": "q"}).status_code, 400)
        self.assertEqual(self.client.post(self.URL, {"question": "q", "answer": "a" * 5001}).status_code, 400)

    def test_template_without_ai(self):
        with self.settings(GEMINI_API_KEY=None):
            res = self.client.post(self.URL, {"question": "What is REST?", "answer": "An API style."})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["source"], "template")
        self.assertIn("more detail", res.data["follow_up"])

    def test_ai_follow_up_and_junk(self):
        good = json.dumps({"follow_up": "Why did you pick Redis over Memcached?", "reason": "You named Redis."})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.follow_up.call_gemini_json", return_value=good):
            res = self.client.post(self.URL, {"question": "q", "answer": "I used Redis for caching."})
        self.assertEqual(res.data["source"], "ai")
        self.assertIn("Redis", res.data["follow_up"])
        for bad in ("nope", json.dumps({"follow_up": ""})):
            with self.settings(GEMINI_API_KEY="k"), patch("ai.follow_up.call_gemini_json", return_value=bad):
                res = self.client.post(self.URL, {"question": "q", "answer": "something " * 40})
            self.assertEqual(res.data["source"], "template")
            self.assertIn("hardest part", res.data["follow_up"])


class ReportTests(APITestCase):
    URL = "/api/ai/interview-report/"

    def setUp(self):
        self.user = make_student()
        self.client.force_authenticate(self.user)
        InterviewAnswer.objects.create(user=self.user, question="Q1", answer="a", score=90,
                                       evaluation={"strengths": ["Clear"], "weaknesses": ["No example"]})
        InterviewAnswer.objects.create(user=self.user, question="Q2", answer="a", score=40,
                                       evaluation={"strengths": ["Short"], "weaknesses": ["Too vague"]})
        other = make_student("other")
        InterviewAnswer.objects.create(user=other, question="Q3", answer="a", score=10)

    def test_validation(self):
        self.assertEqual(self.client.post(self.URL, {}).status_code, 400)
        self.assertEqual(self.client.post(self.URL, {"questions": ["never asked"]}, format="json").status_code, 400)

    def test_rule_report_uses_real_scores_only_from_this_user(self):
        with self.settings(GEMINI_API_KEY=None):
            res = self.client.post(self.URL, {"questions": ["Q1", "Q2", "Q3"]}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["average_score"], 65)
        self.assertEqual(res.data["answered"], 2)
        self.assertEqual(res.data["best"]["question"], "Q1")
        self.assertEqual(res.data["weakest"]["score"], 40)
        self.assertIn("Too vague", res.data["improvements"])
        self.assertEqual(res.data["source"], "rules")
        self.assertTrue(res.data["practice_plan"])

    def test_ai_report_keeps_code_scores(self):
        fake = json.dumps({"headline": "Nice", "strengths": ["a"], "improvements": ["b"],
                           "communication_tip": "t", "average_score": 1,
                           "practice_plan": [{"day": "Day 1", "task": "Redo Q2"}], "topics_to_revise": ["REST"]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.report.call_gemini_json", return_value=fake):
            res = self.client.post(self.URL, {"questions": ["Q1", "Q2"]}, format="json")
        self.assertEqual(res.data["source"], "ai")
        self.assertEqual(res.data["average_score"], 65)  # AI cannot change the number
        self.assertEqual(res.data["topics_to_revise"], ["REST"])

    def test_ai_failure_falls_back(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.report.call_gemini_json", return_value="{}"):
            res = self.client.post(self.URL, {"questions": ["Q1"]}, format="json")
        self.assertEqual(res.data["source"], "rules")
