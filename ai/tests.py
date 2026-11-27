import json
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from accounts.models import UserRole
from .models import InterviewAnswer
from .nlp_processor import find_skills


def make_pdf(text):
    """Build a tiny one-page PDF in plain Python (no PDF library needed)."""
    lines = text.split("\n")
    stream = "BT /F1 11 Tf 72 760 Td 14 TL\n" + "".join(
        "(" + l.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") + ") '\n"
        for l in lines
    ) + "ET"
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        "/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = "%PDF-1.4\n"
    offsets = []
    for i, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n{body}\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n"
    out += "".join(f"{o:010d} 00000 n \n" for o in offsets)
    out += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF"
    return out.encode("latin-1")


RESUME = (
    "Education\nB.Tech in Computer Science\n"
    "Skills\nPython, Django, React, SQL, Git, Docker, JavaScript\n"
    "Projects\nBuilt a placement portal that reduced manual work by 40%.\n"
    "Experience\nInternship at Acme. Developed REST APIs. Improved speed by 25%.\n"
    "tej@example.com linkedin.com/in/tej github.com/tej"
)


class SkillMatchingTests(APITestCase):
    def test_word_boundaries(self):
        # 'java' must not match inside 'javascript'; 'c++' and 'node.js' work
        self.assertEqual(find_skills("I know javascript"), ["javascript"])
        self.assertIn("c++", find_skills("Languages: C++, Python"))
        self.assertIn("node.js", find_skills("backend with Node.js"))


class AiEndpointTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("stu", password="Str0ng-pass-123")
        UserRole.objects.create(user=self.user, role="student")

    def test_resume_requires_login(self):
        res = self.client.post("/api/ai/analyze-resume/", {}, format="multipart")
        self.assertEqual(res.status_code, 401)

    def test_rejects_non_pdf(self):
        self.client.force_authenticate(self.user)
        f = SimpleUploadedFile("resume.pdf", b"not a pdf at all", content_type="application/pdf")
        res = self.client.post("/api/ai/analyze-resume/", {"resume": f}, format="multipart")
        self.assertEqual(res.status_code, 400)

    def test_analyzes_resume(self):
        self.client.force_authenticate(self.user)
        f = SimpleUploadedFile("resume.pdf", make_pdf(RESUME), content_type="application/pdf")
        res = self.client.post("/api/ai/analyze-resume/", {"resume": f}, format="multipart")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertIn("python", res.data["nlp"]["skills"])
        self.assertGreater(res.data["ats_score"], 40)
        self.assertTrue(res.data["contact"]["email"])
        self.assertTrue(len(res.data["ats_breakdown"]) >= 5)
        self.assertEqual(len(self.client.get("/api/ai/resume-history/").data), 1)

    def test_evaluate_validates_input(self):
        self.client.force_authenticate(self.user)
        res = self.client.post("/api/ai/evaluate-answer/", {"question": "q"}, format="json")
        self.assertEqual(res.status_code, 400)
        res = self.client.post(
            "/api/ai/evaluate-answer/", {"question": "q", "answer": "x" * 6000}, format="json"
        )
        self.assertEqual(res.status_code, 400)

    def test_evaluate_requires_login(self):
        res = self.client.post("/api/ai/evaluate-answer/", {"question": "q", "answer": "a"}, format="json")
        self.assertEqual(res.status_code, 401)

    def test_evaluate_success_saves_history_and_has_score_text(self):
        self.client.force_authenticate(self.user)
        fake = json.dumps({
            "score": 82, "relevance": "On topic", "strengths": ["clear"],
            "weaknesses": ["short"], "suggestions": ["add example"], "sample_answer": "Better...",
        })
        with self.settings(GEMINI_API_KEY="test"), patch("ai.views.call_gemini", return_value=fake):
            res = self.client.post(
                "/api/ai/evaluate-answer/", {"question": "Tell me about yourself", "answer": "I am a dev"},
                format="json",
            )
        self.assertEqual(res.status_code, 200)
        self.assertIn("82/100", res.data["feedback"])  # old frontend regex still works
        self.assertEqual(res.data["evaluation"]["score"], 82)
        self.assertEqual(InterviewAnswer.objects.count(), 1)
        hist = self.client.get("/api/ai/interview-history/").data
        self.assertEqual(hist["average_score"], 82.0)

    def test_gemini_failure_does_not_leak_internal_error(self):
        self.client.force_authenticate(self.user)
        with self.settings(GEMINI_API_KEY="test"), patch(
            "ai.views.call_gemini", side_effect=RuntimeError("secret-api-key-leak")
        ):
            res = self.client.post(
                "/api/ai/evaluate-answer/", {"question": "q", "answer": "a"}, format="json"
            )
        self.assertEqual(res.status_code, 502)
        self.assertNotIn("secret-api-key-leak", json.dumps(res.data))


def jpeg_frame(extra=b"x"):
    import base64
    return "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff" + extra).decode()


class ObserveAnswerTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("stu", password="Str0ng-pass-123")
        UserRole.objects.create(user=self.user, role="student")
        self.url = "/api/ai/observe-answer/"

    def post(self, **body):
        return self.client.post(self.url, body, format="json")

    def test_requires_login(self):
        res = self.post(question="q", frames=[jpeg_frame(), jpeg_frame()])
        self.assertEqual(res.status_code, 401)

    def test_validates_frames(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.post(question="q").status_code, 400)
        self.assertEqual(self.post(question="q", frames=[jpeg_frame()]).status_code, 400)
        self.assertEqual(self.post(question="q", frames=[jpeg_frame()] * 7).status_code, 400)
        self.assertEqual(self.post(question="q", frames=["nope", "nope"]).status_code, 400)
        big = jpeg_frame(b"x" * (200 * 1024))
        self.assertEqual(self.post(question="q", frames=[big, big]).status_code, 400)
        self.assertEqual(self.post(frames=[jpeg_frame()] * 2).status_code, 400)

    def test_success_returns_clean_structure(self):
        self.client.force_authenticate(self.user)
        fake = json.dumps({
            "overall_score": 140,  # out of range, must be clamped
            "eye_contact": {"rating": "good", "note": "Looks at the camera."},
            "posture": {"rating": "weird", "note": "Upright."},  # bad rating -> okay
            "strengths": ["Calm"], "improvements": ["Raise the camera"],
        })
        with self.settings(GEMINI_API_KEY="test"), patch("ai.views.call_gemini_vision", return_value=fake) as call:
            res = self.post(question="Tell me about yourself", frames=[jpeg_frame(), jpeg_frame()])
        self.assertEqual(res.status_code, 200)
        obs = res.data["observation"]
        self.assertEqual(obs["overall_score"], 100)
        self.assertEqual(obs["posture"]["rating"], "okay")
        self.assertEqual(obs["movement"]["rating"], "okay")  # missing -> default
        self.assertEqual(len(call.call_args[0][1]), 2)  # two images reached the model

    def test_failure_does_not_leak(self):
        self.client.force_authenticate(self.user)
        with self.settings(GEMINI_API_KEY="test"), patch(
            "ai.views.call_gemini_vision", side_effect=RuntimeError("secret-leak")
        ):
            res = self.post(question="q", frames=[jpeg_frame(), jpeg_frame()])
        self.assertEqual(res.status_code, 502)
        self.assertNotIn("secret-leak", json.dumps(res.data))


class ProctorTests(APITestCase):
    def setUp(self):
        from datetime import timedelta
        from django.utils import timezone
        from jobs.models import Application, Job

        mk = lambda name, role: self._user(name, role)
        self.student = mk("stu", "student")
        self.other_student = mk("stu2", "student")
        self.recruiter = mk("rec", "recruiter")
        self.other_recruiter = mk("rec2", "recruiter")
        self.job = Job.objects.create(
            owner=self.recruiter, title="Dev", company="Acme", location="Pune",
            description="d", required_skills="python", salary="5",
            deadline=timezone.localdate() + timedelta(days=5),
        )
        Application.objects.create(user=self.student, job=self.job)

    def _user(self, name, role):
        user = User.objects.create_user(name, password="Str0ng-pass-123")
        UserRole.objects.create(user=user, role=role)
        return user

    def start(self):
        self.client.force_authenticate(self.student)
        res = self.client.post("/api/ai/proctor/start/", {"job_id": self.job.id}, format="json")
        return res

    def event(self, session_id, kind):
        return self.client.post(f"/api/ai/proctor/{session_id}/event/", {"type": kind}, format="json")

    def test_must_apply_first(self):
        self.client.force_authenticate(self.other_student)
        res = self.client.post("/api/ai/proctor/start/", {"job_id": self.job.id}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_recruiter_cannot_start(self):
        self.client.force_authenticate(self.recruiter)
        res = self.client.post("/api/ai/proctor/start/", {"job_id": self.job.id}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_three_strikes_terminate_and_lock(self):
        sid = self.start().data["session_id"]

        r1 = self.event(sid, "left_window")
        self.assertEqual(r1.data["strikes"], 1)
        self.assertIn("Warning 1 of 3", r1.data["message"])
        self.assertEqual(r1.data["status"], "active")

        self.assertEqual(self.event(sid, "paste").data["strikes"], 2)
        r3 = self.event(sid, "fullscreen_exit")
        self.assertEqual(r3.data["status"], "terminated")
        self.assertIn("terminated", r3.data["message"])

        # nothing more is counted once it has ended
        r4 = self.event(sid, "left_window")
        self.assertEqual(r4.data["strikes"], 3)
        self.assertEqual(r4.data["status"], "terminated")

    def test_minor_events_are_logged_but_not_counted(self):
        sid = self.start().data["session_id"]
        for kind in ("copy", "context_menu", "offline"):
            res = self.event(sid, kind)
            self.assertFalse(res.data["counted"])
        self.assertEqual(res.data["strikes"], 0)
        self.assertEqual(res.data["status"], "active")

    def test_unknown_event_rejected(self):
        sid = self.start().data["session_id"]
        self.assertEqual(self.event(sid, "reset_strikes").status_code, 400)

    def test_other_student_cannot_touch_session(self):
        sid = self.start().data["session_id"]
        self.client.force_authenticate(self.other_student)
        self.assertEqual(self.event(sid, "left_window").status_code, 404)
        res = self.client.post(f"/api/ai/proctor/{sid}/finish/")
        self.assertEqual(res.status_code, 404)

    def test_no_second_attempt_after_finish_or_termination(self):
        sid = self.start().data["session_id"]
        self.client.post(f"/api/ai/proctor/{sid}/finish/")
        self.assertEqual(self.start().status_code, 400)

    def test_unfinished_attempt_is_abandoned_and_can_retry(self):
        from .models import ProctorSession
        first = self.start().data["session_id"]
        second = self.start()
        self.assertEqual(second.status_code, 201)
        self.assertEqual(ProctorSession.objects.get(id=first).status, "abandoned")

    def test_finish_does_not_overwrite_termination(self):
        sid = self.start().data["session_id"]
        for kind in ("left_window", "left_window", "left_window"):
            self.event(sid, kind)
        res = self.client.post(f"/api/ai/proctor/{sid}/finish/")
        self.assertEqual(res.data["status"], "terminated")

    def test_recruiter_sees_report_only_for_own_job(self):
        sid = self.start().data["session_id"]
        self.event(sid, "left_window")

        self.client.force_authenticate(self.recruiter)
        res = self.client.get(f"/api/ai/proctor/job/{self.job.id}/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data[0]["username"], "stu")
        self.assertEqual(res.data[0]["strikes"], 1)
        self.assertEqual(res.data[0]["events"][0]["type"], "left_window")

        res = self.client.get(f"/api/jobs/applicants/{self.job.id}/")
        self.assertEqual(res.data[0]["integrity"]["strikes"], 1)

        self.client.force_authenticate(self.other_recruiter)
        self.assertEqual(self.client.get(f"/api/ai/proctor/job/{self.job.id}/").status_code, 404)

        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get(f"/api/ai/proctor/job/{self.job.id}/").status_code, 403)
