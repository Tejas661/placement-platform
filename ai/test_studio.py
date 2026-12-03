import json
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import UserRole
from jobs.models import Job
from .models import ResumeScan

RESUME = """Tejas Sharma
tejas@mail.com
Skills
Python, Django, SQL, Git
Projects
- Built a placement portal with Django that served 500 students
- Reduced screening time by 40% using automated scoring
Experience
Software Intern, Acme (2024)
- Developed 8 REST APIs that handled 10k requests per day
Education
B.Tech Computer Science 2026"""

AI = {
    "recruiter_view": {"verdict": "Shortlist | maybe", "first_impression": "Clear and technical.",
                       "strong_signals": ["Real numbers"], "red_flags": ["No deployment proof"],
                       "questions_to_expect": ["How did you handle 10k requests per day?"]},
    "tailored": {"headline": "Backend Developer", "summary": "Backend developer who builds APIs.",
                 "skills_order": ["Django", "Python", "Kubernetes"],  # Kubernetes is NOT in the resume
                 "bullets": [
                     {"original": "Developed 8 REST APIs that handled 10k requests per day", "improved": "Built 8 REST APIs serving 10k requests per day."},
                     {"original": "Led a team of 50 engineers at Google", "improved": "Invented line"}]},  # not in the resume
    "jd_keywords": ["Python", "Kubernetes", "Docker", "SQL"],
}


class StudioTests(APITestCase):
    def setUp(self):
        mk = lambda n, r: (lambda u: (UserRole.objects.create(user=u, role=r), u)[1])(
            User.objects.create_user(n, password="Str0ng-pass-123"))
        self.student, self.other, self.rec = mk("stu", "student"), mk("other", "student"), mk("rec", "recruiter")
        self.scan = ResumeScan.objects.create(user=self.student, ats_score=70, skills=["python"], text=RESUME)
        self.client.force_authenticate(self.student)

    def run_studio(self, ai=AI, **body):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.studio.call_gemini_json", return_value=json.dumps(ai)):
            return self.client.post("/api/ai/resume-studio/", body, format="json")

    def test_students_only(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post("/api/ai/resume-studio/", {}, format="json").status_code, 401)
        self.client.force_authenticate(self.rec)
        self.assertEqual(self.client.post("/api/ai/resume-studio/", {}, format="json").status_code, 403)

    def test_needs_a_scanned_resume(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.post("/api/ai/resume-studio/", {}, format="json").status_code, 400)

    def test_cannot_use_someone_elses_scan(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(self.run_studio(scan_id=self.scan.id).status_code, 404)

    def test_old_scans_without_text_are_refused_clearly(self):
        old = ResumeScan.objects.create(user=self.other, ats_score=50, skills=[], text="")
        self.client.force_authenticate(self.other)
        res = self.run_studio(scan_id=old.id)
        self.assertEqual(res.status_code, 400)
        self.assertIn("scan your resume again", res.data["error"].lower())

    def test_verdict_and_advice_are_returned(self):
        res = self.run_studio(job_description="We need a Python, Docker and SQL developer")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["recruiter_view"]["verdict"], "shortlist")
        self.assertEqual(res.data["recruiter_view"]["red_flags"], ["No deployment proof"])
        self.assertEqual(res.data["target"], "Pasted job description")

    def test_the_ai_cannot_invent_skills_or_resume_lines(self):
        res = self.run_studio(job_description="Backend role")
        tailored = res.data["tailored"]
        self.assertEqual(tailored["skills_order"], ["Django", "Python"])        # Kubernetes dropped
        self.assertEqual(len(tailored["bullets"]), 1)                            # invented line dropped
        self.assertIn("8 REST APIs", tailored["bullets"][0]["original"])

    def test_keyword_coverage_is_checked_against_the_real_resume(self):
        res = self.run_studio(job_description="Backend role")
        cov = res.data["coverage"]
        self.assertEqual(cov["present"], ["Python", "SQL"])
        self.assertEqual(cov["missing"], ["Kubernetes", "Docker"])
        self.assertEqual(cov["percent"], 50)

    def test_platform_job_keywords_are_included(self):
        job = Job.objects.create(owner=self.rec, title="Backend Dev", company="Acme", location="Pune",
                                 description="d", required_skills="python, redis", salary="5",
                                 deadline=timezone.localdate() + timedelta(days=3))
        res = self.run_studio(job_id=job.id)
        self.assertIn("redis", res.data["coverage"]["missing"])
        self.assertEqual(res.data["target"], "Backend Dev")

    def test_no_target_means_no_coverage(self):
        self.assertIsNone(self.run_studio().data["coverage"])

    def test_failures_are_clean(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.studio.call_gemini_json", side_effect=RuntimeError("secret-leak")):
            res = self.client.post("/api/ai/resume-studio/", {}, format="json")
        self.assertEqual(res.status_code, 502)
        self.assertNotIn("secret-leak", json.dumps(res.data))
        with self.settings(GEMINI_API_KEY="k"), patch("ai.studio.call_gemini_json", return_value="not json"):
            self.assertEqual(self.client.post("/api/ai/resume-studio/", {}, format="json").status_code, 502)
        with self.settings(GEMINI_API_KEY=None):
            self.assertEqual(self.client.post("/api/ai/resume-studio/", {}, format="json").status_code, 503)


class ResumeInterviewTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("stu", password="Str0ng-pass-123")
        UserRole.objects.create(user=self.user, role="student")
        self.client.force_authenticate(self.user)

    def ask(self, **body):
        return self.client.post("/api/ai/questions/", {"source": "resume", **body}, format="json")

    def test_needs_a_scanned_resume(self):
        self.assertEqual(self.ask().status_code, 400)

    def test_without_ai_questions_are_about_the_students_own_projects(self):
        ResumeScan.objects.create(user=self.user, ats_score=70, skills=[], text=RESUME)
        with self.settings(GEMINI_API_KEY=None):
            res = self.ask(count=6)
        self.assertEqual(res.data["source"], "bank")
        self.assertEqual(res.data["label"], "Your resume")
        text = " ".join(res.data["questions"])
        self.assertIn("placement portal", text)
        self.assertIn("REST APIs", text)

    def test_ai_gets_the_resume_text(self):
        ResumeScan.objects.create(user=self.user, ats_score=70, skills=[], text=RESUME)
        fake = json.dumps({"questions": ["Q1?", "Q2?", "Q3?", "Q4?"]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.questions.call_gemini_json", return_value=fake) as call:
            res = self.ask(count=4, level="intermediate")
        self.assertEqual(res.data["source"], "ai")
        self.assertIn("placement portal", call.call_args[0][0])

    def test_never_uses_another_students_resume(self):
        other = User.objects.create_user("other", password="Str0ng-pass-123")
        ResumeScan.objects.create(user=other, ats_score=90, skills=[], text="SECRET other resume with COBOL")
        self.assertEqual(self.ask().status_code, 400)


class ScanKeepsTextTests(APITestCase):
    def test_analyze_resume_stores_the_text_and_returns_the_scan_id(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        from .tests import make_pdf
        user = User.objects.create_user("stu", password="Str0ng-pass-123")
        UserRole.objects.create(user=user, role="student")
        self.client.force_authenticate(user)
        f = SimpleUploadedFile("r.pdf", make_pdf(RESUME), content_type="application/pdf")
        with self.settings(GEMINI_API_KEY=None):
            res = self.client.post("/api/ai/analyze-resume/", {"resume": f}, format="multipart")
        scan = ResumeScan.objects.get(id=res.data["scan_id"])
        self.assertEqual(scan.user, user)
        self.assertIn("placement portal", scan.text)
