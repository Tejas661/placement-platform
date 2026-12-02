import json
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import StudentProfile, UserRole
from jobs.models import Job


class AssistantTests(APITestCase):
    def setUp(self):
        mk = lambda n, r: (lambda u: (UserRole.objects.create(user=u, role=r), u)[1])(
            User.objects.create_user(n, password="Str0ng-pass-123"))
        self.student, self.other, self.rec = mk("stu", "student"), mk("other", "student"), mk("rec", "recruiter")
        StudentProfile.objects.create(user=self.student, college="ABC", course="BTech", skills="python, sql", graduation_year=2026)
        StudentProfile.objects.create(user=self.other, college="SECRET COLLEGE", course="X", skills="cobol", graduation_year=2025)
        Job.objects.create(owner=self.rec, title="Backend Dev", company="Acme", location="Pune", description="d",
                           required_skills="python, django", salary="6 LPA", deadline=timezone.localdate() + timedelta(days=4))
        self.client.force_authenticate(self.student)

    def chat(self, messages, **extra):
        return self.client.post("/api/ai/assistant/", {"messages": messages, **extra}, format="json")

    def test_students_only(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.chat([{"role": "user", "content": "hi"}]).status_code, 401)
        self.client.force_authenticate(self.rec)
        self.assertEqual(self.chat([{"role": "user", "content": "hi"}]).status_code, 403)

    def test_validation(self):
        for bad in ([], "hello", [{"role": "user", "content": ""}], [{"role": "hacker", "content": "x"}],
                    [{"role": "assistant", "content": "I am last"}], [{"role": "user", "content": "x" * 1001}]):
            with self.settings(GEMINI_API_KEY="k"):
                self.assertEqual(self.chat(bad).status_code, 400, bad)

    def test_reply_uses_this_students_facts_and_no_one_elses(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.assistant.call_gemini_text", return_value="Learn Django first.") as call:
            res = self.chat([{"role": "user", "content": "Which job fits me?"}], page="dashboard")
        self.assertEqual(res.data["reply"], "Learn Django first.")
        prompt = call.call_args[0][0]
        self.assertIn("python", prompt)
        self.assertIn("Backend Dev", prompt)
        self.assertIn("django", prompt)           # the missing skill
        self.assertIn("Which job fits me?", prompt)
        self.assertIn("dashboard", prompt)
        self.assertNotIn("SECRET COLLEGE", prompt)  # another student's data never reaches the model
        self.assertNotIn("cobol", prompt)

    def test_only_recent_messages_are_sent(self):
        history = []
        for i in range(15):
            history += [{"role": "user", "content": f"question {i}"}, {"role": "assistant", "content": f"answer {i}"}]
        history.append({"role": "user", "content": "latest"})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.assistant.call_gemini_text", return_value="ok") as call:
            self.chat(history)
        prompt = call.call_args[0][0]
        self.assertIn("latest", prompt)
        self.assertNotIn("question 0", prompt)

    def test_failure_returns_clean_json(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.assistant.call_gemini_text", side_effect=RuntimeError("secret-key-leak")):
            res = self.chat([{"role": "user", "content": "hi"}])
        self.assertEqual(res.status_code, 502)
        self.assertNotIn("secret-key-leak", json.dumps(res.data))

    def test_not_configured(self):
        with self.settings(GEMINI_API_KEY=None):
            self.assertEqual(self.chat([{"role": "user", "content": "hi"}]).status_code, 503)
