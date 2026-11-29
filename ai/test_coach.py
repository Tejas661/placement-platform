import json
from unittest.mock import patch

from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from accounts.models import UserRole


class CoachTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("stu", password="Str0ng-pass-123")
        UserRole.objects.create(user=self.user, role="student")
        self.client.force_authenticate(self.user)

    def test_requires_a_student(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post("/api/ai/coach/").status_code, 401)

    def test_rule_based_plan_without_ai(self):
        with self.settings(GEMINI_API_KEY=None):
            res = self.client.post("/api/ai/coach/")
        self.assertEqual(res.data["source"], "rules")
        plan = res.data["plan"]
        self.assertTrue(plan["focus"])
        self.assertEqual(len(plan["this_week"]), 5)
        self.assertIn("profile", " ".join(f["title"] for f in plan["focus"]).lower())

    def test_ai_plan_is_used_and_cleaned(self):
        fake = json.dumps({"headline": "Good start", "encouragement": "Keep going",
                           "focus": [{"title": "Learn SQL", "why": "w", "action": "a"}, {"title": ""}],
                           "this_week": ["Do X", "", "Do Y"]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.coach.call_gemini_json", return_value=fake):
            res = self.client.post("/api/ai/coach/")
        self.assertEqual(res.data["source"], "ai")
        self.assertEqual(len(res.data["plan"]["focus"]), 1)
        self.assertEqual(res.data["plan"]["this_week"], ["Do X", "Do Y"])

    def test_ai_failure_falls_back_to_rules(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.coach.call_gemini_json", side_effect=RuntimeError("x")):
            res = self.client.post("/api/ai/coach/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["source"], "rules")
