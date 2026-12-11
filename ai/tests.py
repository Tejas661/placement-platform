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

    def test_two_warnings_then_terminate_and_lock(self):
        sid = self.start().data["session_id"]

        r1 = self.event(sid, "left_window")
        self.assertEqual(r1.data["strikes"], 1)
        self.assertIn("Warning 1 of 2", r1.data["message"])
        self.assertEqual(r1.data["status"], "active")

        r2 = self.event(sid, "paste")
        self.assertEqual(r2.data["strikes"], 2)
        self.assertIn("Final warning", r2.data["message"])
        self.assertEqual(r2.data["status"], "active")

        r3 = self.event(sid, "fullscreen_exit")
        self.assertEqual(r3.data["status"], "terminated")
        self.assertIn("terminated", r3.data["message"])

        # nothing more is counted once it has ended
        r4 = self.event(sid, "left_window")
        self.assertEqual(r4.data["strikes"], 3)
        self.assertEqual(r4.data["status"], "terminated")

    def test_camera_events_count_as_warnings(self):
        sid = self.start().data["session_id"]
        for kind, n in (("multiple_faces", 1), ("no_face", 2)):
            res = self.event(sid, kind)
            self.assertTrue(res.data["counted"])
            self.assertEqual(res.data["strikes"], n)
        self.assertEqual(self.event(sid, "camera_off").data["status"], "terminated")

    def test_minor_events_are_logged_but_not_counted(self):
        sid = self.start().data["session_id"]
        for kind in ("copy", "context_menu", "offline", "monitor_off"):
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


class QuestionTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("stu", password="Str0ng-pass-123")
        UserRole.objects.create(user=self.user, role="student")
        self.client.force_authenticate(self.user)

    def ask(self, **body):
        return self.client.post("/api/ai/questions/", body, format="json")

    def test_requires_login(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.ask(domain="software").status_code, 401)

    def test_lists_domains(self):
        res = self.client.get("/api/ai/domains/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("software", [d["key"] for d in res.data])

    def test_bank_is_used_without_api_key(self):
        with self.settings(GEMINI_API_KEY=None):
            res = self.ask(domain="data_ai", count=4)
        self.assertEqual(res.data["source"], "bank")
        self.assertEqual(len(res.data["questions"]), 4)
        self.assertIn("data", res.data["label"].lower())

    def test_ai_questions_are_used_and_cleaned(self):
        fake = json.dumps({"questions": ["Q one?", "  Q two?  ", "", "Q three?", "Q four?"]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.questions.call_gemini_json", return_value=fake):
            res = self.ask(domain="web", level="experienced", count=5)
        self.assertEqual(res.data["source"], "ai")
        self.assertEqual(res.data["questions"], ["Q one?", "Q two?", "Q three?", "Q four?"])

    def test_ai_failure_falls_back_to_bank(self):
        with self.settings(GEMINI_API_KEY="k"), patch(
            "ai.questions.call_gemini_json", side_effect=RuntimeError("boom")
        ):
            res = self.ask(domain="finance", count=5)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["source"], "bank")
        self.assertEqual(len(res.data["questions"]), 5)

    def test_unusable_ai_answer_falls_back(self):
        with self.settings(GEMINI_API_KEY="k"), patch(
            "ai.questions.call_gemini_json", return_value='{"questions": ["only one"]}'
        ):
            res = self.ask(domain="hr")
        self.assertEqual(res.data["source"], "bank")

    def test_validation(self):
        self.assertEqual(self.ask().status_code, 400)
        self.assertEqual(self.ask(domain="astrology").status_code, 400)
        self.assertEqual(self.ask(domain="hr", level="god").status_code, 400)
        self.assertEqual(self.ask(domain="hr", count="many").status_code, 400)

    def test_count_is_clamped(self):
        with self.settings(GEMINI_API_KEY=None):
            self.assertEqual(len(self.ask(domain="software", count=99).data["questions"]), 6)
            self.assertEqual(len(self.ask(domain="software", count=1).data["questions"]), 3)

    def test_job_based_questions_use_its_skills(self):
        from datetime import timedelta
        from django.utils import timezone
        from jobs.models import Job

        recruiter = User.objects.create_user("rec", password="Str0ng-pass-123")
        job = Job.objects.create(
            owner=recruiter, title="Backend Dev", company="Acme", location="Pune",
            description="d", required_skills="python, django", salary="5",
            deadline=timezone.localdate() + timedelta(days=3),
        )
        with self.settings(GEMINI_API_KEY=None):
            res = self.ask(job_id=job.id, count=4)
        self.assertEqual(res.data["label"], "Backend Dev")
        text = " ".join(res.data["questions"]).lower()
        self.assertIn("python", text)
        self.assertIn("django", text)
        self.assertEqual(self.ask(job_id=9999).status_code, 404)


class ResumeRobustnessTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("stu", password="Str0ng-pass-123")
        UserRole.objects.create(user=self.user, role="student")
        self.client.force_authenticate(self.user)

    def upload(self):
        f = SimpleUploadedFile("r.pdf", make_pdf(RESUME), content_type="application/pdf")
        return self.client.post("/api/ai/analyze-resume/", {"resume": f}, format="multipart")

    def test_one_broken_page_does_not_break_the_resume(self):
        from pypdf import PageObject
        good = PageObject.extract_text

        calls = {"n": 0}

        def flaky(self_page, *a, **k):
            calls["n"] += 1
            if calls["n"] == 1:
                raise RuntimeError("weird font")
            return good(self_page, *a, **k)

        with patch.object(PageObject, "extract_text", flaky):
            res = self.upload()
        # the only page failed -> friendly 400, never a 500
        self.assertEqual(res.status_code, 400)
        self.assertIn("No readable text", res.data["error"])

    def test_broken_characters_do_not_crash_the_response(self):
        from pypdf import PageObject

        bad_text = RESUME + " broken \ud835 char \x00 end"
        with patch.object(PageObject, "extract_text", lambda *a, **k: bad_text):
            res = self.upload()
        self.assertEqual(res.status_code, 200)
        res.render() if hasattr(res, "render") else None  # JSON must be producible
        self.assertNotIn("\x00", res.data["text"])

    def test_unexpected_error_returns_json_not_html(self):
        with patch("ai.views.process_resume", side_effect=RuntimeError("boom")):
            res = self.upload()
        self.assertEqual(res.status_code, 500)
        self.assertEqual(res["Content-Type"], "application/json")
        self.assertIn("error", res.data)
        self.assertNotIn("boom", json.dumps(res.data))


class ResumeAiReviewTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("stu", password="Str0ng-pass-123")
        UserRole.objects.create(user=self.user, role="student")
        self.client.force_authenticate(self.user)

    def upload(self, text=RESUME, **extra):
        f = SimpleUploadedFile("r.pdf", make_pdf(text), content_type="application/pdf")
        return self.client.post("/api/ai/analyze-resume/", {"resume": f, **extra}, format="multipart")

    REVIEW = json.dumps({
        "summary": "Strong backend resume.", "domain": "Backend Development",
        "strengths": ["Real project with numbers"], "weaknesses": ["No summary"],
        "rewrites": [{"original": "Developed REST APIs.", "improved": "Built 12 REST APIs serving [X] users."}],
        "missing_keywords": ["kubernetes"], "target_fit": 72, "target_note": "Good fit, missing Kubernetes.",
    })

    def test_different_resumes_get_different_scores_and_facts(self):
        strong = self.upload().data
        weak = self.upload("Ravi Kumar. I am hard working. I know computer. Worked on many things in the office.").data
        self.assertGreater(strong["ats_score"], weak["ats_score"] + 30)
        self.assertNotEqual(strong["preview"], weak["preview"])
        self.assertGreater(strong["word_count"], weak["word_count"])
        self.assertNotEqual(strong["nlp"]["skills"], weak["nlp"]["skills"])

    def test_ai_review_is_returned_with_pasted_job(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.views.call_gemini_json", return_value=self.REVIEW):
            res = self.upload(job_description="Looking for a Python and Django developer with Kubernetes.")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["ai_review"]["domain"], "Backend Development")
        self.assertEqual(res.data["ai_review"]["rewrites"][0]["original"], "Developed REST APIs.")
        match = res.data["job_match"]
        self.assertEqual(match["ai_fit"], 72)
        self.assertIn("python", match["matched_skills"])
        self.assertIsNone(res.data["ai_error"])

    def test_ai_failure_still_returns_the_ats_score(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.views.call_gemini_json", side_effect=RuntimeError("x")):
            res = self.upload()
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.data["ai_review"])
        self.assertIn("ATS score is still valid", res.data["ai_error"])
        self.assertGreater(res.data["ats_score"], 0)

    def test_pasted_description_without_known_skills_shows_no_fake_zero(self):
        with self.settings(GEMINI_API_KEY=None):
            res = self.upload(job_description="We need someone friendly and hard working.")
        self.assertIsNone(res.data["job_match"]["match_percentage"])


class ResumeDeepReviewTests(APITestCase):
    def test_grammar_summary_and_tailoring_are_returned_and_cleaned(self):
        user = User.objects.create_user("stu", password="Str0ng-pass-123")
        UserRole.objects.create(user=user, role="student")
        self.client.force_authenticate(user)
        fake = json.dumps({
            "summary": "s", "domain": "Backend", "strengths": ["a"], "weaknesses": ["b"], "rewrites": [],
            "missing_keywords": [], "target_fit": 60, "target_note": "ok",
            "grammar": [{"line": "I has built", "issue": "tense", "fix": "I built"}, {"line": "", "issue": "x", "fix": "y"}],
            "summary_suggestion": "Backend developer who builds reliable APIs.",
            "tailored_changes": ["Add Kubernetes to skills", "", "Mention Docker in project 1"],
        })
        f = SimpleUploadedFile("r.pdf", make_pdf(RESUME), content_type="application/pdf")
        with self.settings(GEMINI_API_KEY="k"), patch("ai.views.call_gemini_json", return_value=fake):
            res = self.client.post("/api/ai/analyze-resume/", {"resume": f, "job_description": "Python and Kubernetes role"}, format="multipart")
        review = res.data["ai_review"]
        self.assertEqual(review["grammar"], [{"line": "I has built", "issue": "tense", "fix": "I built"}])
        self.assertEqual(review["tailored_changes"], ["Add Kubernetes to skills", "Mention Docker in project 1"])
        self.assertIn("reliable APIs", review["summary_suggestion"])
        self.assertIn("python", [s.lower() for s in res.data["extracted"]["skills"]])
        self.assertEqual(sum(b["max"] for b in res.data["ats_breakdown"]), 100)


class BadJobIdTests(APITestCase):
    """A wrong job_id must give a clean 404, never a 500 server error."""

    def setUp(self):
        self.user = User.objects.create_user("badid", password="Str0ng-pass-123")
        UserRole.objects.create(user=self.user, role="student")
        self.client.force_authenticate(self.user)

    def test_questions_with_text_job_id(self):
        self.assertEqual(self.client.post("/api/ai/questions/", {"job_id": "abc"}, format="json").status_code, 404)

    def test_proctor_start_with_text_job_id(self):
        self.assertEqual(self.client.post("/api/ai/proctor/start/", {"job_id": "abc"}, format="json").status_code, 404)

    def test_analyze_resume_with_text_job_id(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        pdf = SimpleUploadedFile("r.pdf", b"%PDF-1.4", content_type="application/pdf")
        with patch("ai.views.extract_text_from_pdf", return_value="Python developer " * 10):
            res = self.client.post("/api/ai/analyze-resume/", {"resume": pdf, "job_id": "abc"}, format="multipart")
        self.assertEqual(res.status_code, 404)
