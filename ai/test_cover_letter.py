import json
from datetime import date, timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from accounts.models import StudentProfile, UserRole
from jobs.models import Job

from .models import ResumeScan

URL = "/api/ai/cover-letter/"
GOOD = json.dumps({
    "subject": "Application for Backend Intern",
    "letter": "Dear Hiring Manager,\n\n" + "I enjoy building APIs with Django and Python. " * 4 + "\n\nSincerely,\nStu",
    "highlights": ["Python", "", "Django"],
})


class CoverLetterTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("stu", password="Str0ng-pass-123", first_name="Stu", last_name="Dent")
        UserRole.objects.create(user=self.user, role="student")
        StudentProfile.objects.create(user=self.user, college="ABC College", course="B.Tech CSE",
                                      skills="Python, Django, SQL", graduation_year=2027)
        self.job = Job.objects.create(title="Backend Intern", company="Acme", location="Delhi",
                                      description="Build APIs", required_skills="python, django, docker",
                                      salary="20k", deadline=date.today() + timedelta(days=10))
        self.client.force_authenticate(self.user)

    def test_requires_a_student(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post(URL, {"job_id": self.job.id}).status_code, 401)

    def test_recruiter_is_refused(self):
        boss = User.objects.create_user("boss", password="Str0ng-pass-123")
        UserRole.objects.create(user=boss, role="recruiter")
        self.client.force_authenticate(boss)
        self.assertEqual(self.client.post(URL, {"job_id": self.job.id}).status_code, 403)

    def test_bad_job_ids_are_404_not_500(self):
        for bad in ("abc", "99999", "", None):
            res = self.client.post(URL, {"job_id": bad}, format="json")
            self.assertEqual(res.status_code, 404, bad)

    def test_unknown_tone_rejected(self):
        res = self.client.post(URL, {"job_id": self.job.id, "tone": "angry"})
        self.assertEqual(res.status_code, 400)

    def test_template_letter_without_ai(self):
        with self.settings(GEMINI_API_KEY=None):
            res = self.client.post(URL, {"job_id": self.job.id})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["source"], "template")
        self.assertEqual(res.data["matched_skills"], ["python", "django"])
        self.assertEqual(res.data["missing_skills"], ["docker"])
        self.assertIn("Backend Intern", res.data["letter"])
        self.assertIn("Acme", res.data["letter"])
        self.assertTrue(res.data["letter"].rstrip().endswith("Stu Dent"))

    def test_ai_letter_is_used_and_cleaned(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.cover_letter.call_gemini_json", return_value=GOOD) as m:
            res = self.client.post(URL, {"job_id": self.job.id, "tone": "friendly", "note": "I built a blog API"})
        self.assertEqual(res.data["source"], "ai")
        self.assertEqual(res.data["highlights"], ["Python", "Django"])
        prompt = m.call_args[0][0]
        self.assertIn("I built a blog API", prompt)
        self.assertIn("warm, natural", prompt)

    def test_resume_text_is_sent_to_ai(self):
        ResumeScan.objects.create(user=self.user, ats_score=70, text="Built a Flask shop app")
        with self.settings(GEMINI_API_KEY="k"), patch("ai.cover_letter.call_gemini_json", return_value=GOOD) as m:
            res = self.client.post(URL, {"job_id": self.job.id})
        self.assertTrue(res.data["used_resume"])
        self.assertIn("Built a Flask shop app", m.call_args[0][0])

    def test_ai_failure_or_junk_falls_back_to_template(self):
        for effect in ({"side_effect": RuntimeError("x")}, {"return_value": "not json"},
                       {"return_value": json.dumps({"letter": "too short"})}):
            with self.settings(GEMINI_API_KEY="k"), patch("ai.cover_letter.call_gemini_json", **effect):
                res = self.client.post(URL, {"job_id": self.job.id})
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.data["source"], "template")

    def test_long_note_is_trimmed(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.cover_letter.call_gemini_json", return_value=GOOD) as m:
            self.client.post(URL, {"job_id": self.job.id, "note": "z" * 5000})
        self.assertNotIn("z" * 501, m.call_args[0][0])
