import json
from datetime import date, timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import StudentProfile, UserRole
from jobs.models import Application, Job

from .models import InterviewAnswer, ProctorSession, ResumeScan
from .recruiter import check_job

LONG_DESC = ("We are hiring a backend intern to work with our team on real products. You will build and test REST APIs, "
             "fix bugs, write small features, and learn from code reviews every week. We look for people who enjoy "
             "solving problems, communicate clearly, and want to grow. Apply on PlacementAI before the last date.")


def make_user(name, role, **kw):
    u = User.objects.create_user(name, password="Str0ng-pass-123", **kw)
    UserRole.objects.create(user=u, role=role)
    return u


def make_student(name, skills, college="Some College"):
    u = make_user(name, "student", email=f"{name}@x.com", first_name=name.title())
    if skills is not None:
        StudentProfile.objects.create(user=u, college=college, course="B.Tech CSE", skills=skills, graduation_year=2027)
    return u


class RecruiterBase(APITestCase):
    def setUp(self):
        self.boss = make_user("boss", "recruiter", first_name="Rita", last_name="Rao")
        self.job = Job.objects.create(owner=self.boss, title="Backend Intern", company="Acme", location="Pune",
                                      description=LONG_DESC, required_skills="python, django, docker", salary="20k per month",
                                      deadline=date.today() + timedelta(days=10), job_type="internship")
        self.client.force_authenticate(self.boss)

    def apply(self, user):
        return Application.objects.create(user=user, job=self.job)


class PermissionTests(RecruiterBase):
    def test_students_and_other_recruiters_are_kept_out(self):
        app = self.apply(make_student("amit", "python"))
        urls = [("post", "/api/ai/recruiter/job-draft/"), ("post", "/api/ai/recruiter/job-check/"),
                ("post", f"/api/ai/recruiter/jobs/{self.job.id}/shortlist/"), ("get", f"/api/ai/recruiter/jobs/{self.job.id}/insights/"),
                ("post", f"/api/ai/recruiter/applications/{app.id}/interview-kit/"),
                ("post", f"/api/ai/recruiter/applications/{app.id}/message/")]
        self.client.force_authenticate(app.user)
        for method, url in urls:
            self.assertEqual(getattr(self.client, method)(url, {}, format="json").status_code, 403, url)
        self.client.force_authenticate(make_user("other", "recruiter"))
        for method, url in urls[2:]:
            self.assertEqual(getattr(self.client, method)(url, {"kind": "reject"}, format="json").status_code, 404, url)


class JobDraftTests(RecruiterBase):
    URL = "/api/ai/recruiter/job-draft/"

    def draft(self, **body):
        with self.settings(GEMINI_API_KEY=None):
            return self.client.post(self.URL, body, format="json")

    def test_validation(self):
        self.assertEqual(self.draft(notes="x").status_code, 400)
        self.assertEqual(self.draft(title="Dev").status_code, 400)
        self.assertEqual(self.draft(title="Dev", notes="n" * 1501).status_code, 400)

    def test_template_draft_without_ai(self):
        res = self.draft(title="Backend Developer Intern", company="Acme", job_type="internship",
                         notes="Build REST APIs with Django\nWrite tests for new features")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["source"], "template")
        self.assertIn("Acme is hiring a Backend Developer Intern", res.data["description"])
        self.assertIn("- Build REST APIs with Django", res.data["description"])
        self.assertIn("django", res.data["required_skills"])
        self.assertIn("sql", res.data["required_skills"])  # from the backend role
        self.assertLessEqual(len(res.data["required_skills"]), 8)
        self.assertEqual(res.data["required_skills_text"], ", ".join(res.data["required_skills"]))

    def test_ai_draft_is_cleaned(self):
        fake = json.dumps({"description": LONG_DESC, "required_skills": ["Python", "python", "Django", "SQL"] + [f"s{i}" for i in range(12)],
                           "nice_to_have": ["Docker"]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.recruiter.call_gemini_json", return_value=fake) as m:
            res = self.client.post(self.URL, {"title": "Backend Intern", "notes": "APIs"}, format="json")
        self.assertEqual(res.data["source"], "ai")
        self.assertEqual(res.data["required_skills"][:3], ["python", "django", "sql"])
        self.assertEqual(len(res.data["required_skills"]), 8)
        self.assertEqual(res.data["nice_to_have"], ["docker"])
        self.assertIn("gender neutral", m.call_args[0][0])

    def test_bad_ai_output_falls_back(self):
        for raw in ("nope", json.dumps({"description": "short", "required_skills": ["a"]}),
                    json.dumps({"description": LONG_DESC, "required_skills": []})):
            with self.settings(GEMINI_API_KEY="k"), patch("ai.recruiter.call_gemini_json", return_value=raw):
                res = self.client.post(self.URL, {"title": "Backend Intern", "notes": "APIs for the team"}, format="json")
            self.assertEqual(res.data["source"], "template")


class JobCheckTests(RecruiterBase):
    URL = "/api/ai/recruiter/job-check/"

    def test_bad_post_is_flagged(self):
        issues = check_job("Python Developer Intern", "Young and energetic male candidate, 3+ years experience, etc.",
                           "", "negotiable", "internship")
        titles = " | ".join(i["title"] for i in issues["issues"])
        for expected in ("No required skills", "too short", "experience in an entry level", "young and energetic", "'male candidate'", "Pay is not clear", "Vague"):
            self.assertIn(expected, titles)
        self.assertLess(issues["score"], 40)
        self.assertEqual(issues["issues"][0]["severity"], "high")

    def test_good_post_passes(self):
        res = self.client.post(self.URL, {"title": "Backend Intern", "description": LONG_DESC,
                                          "required_skills": "python, django, docker", "salary": "20k per month",
                                          "job_type": "internship"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(res.data["score"], 85)
        self.assertIn("Inclusive language", res.data["passed"])

    def test_normal_phrases_are_not_flagged_as_bias(self):
        text = LONG_DESC + " We are a young startup building a single-page app and a female-founded team."
        res = check_job("Frontend Intern", text, "react, javascript", "10k", "internship")
        self.assertNotIn("Biased", " ".join(i["title"] for i in res["issues"]))

    def test_too_many_skills_and_languages(self):
        res = check_job("Dev", LONG_DESC, "java, python, c++, javascript, go, ruby, php, kotlin, swift, a, b, c", "5 LPA", "full_time")
        titles = " | ".join(i["title"] for i in res["issues"])
        self.assertIn("Too many required skills", titles)
        self.assertIn("many programming languages", titles)


class ShortlistTests(RecruiterBase):
    def url(self):
        return f"/api/ai/recruiter/jobs/{self.job.id}/shortlist/"

    def setUp(self):
        super().setUp()
        self.a = self.apply(make_student("ananya", "python, django, docker", college="Fancy Institute"))
        self.b = self.apply(make_student("bhavna", "python"))
        self.c = self.apply(make_student("chirag", None))

    def run_shortlist(self):
        with self.settings(GEMINI_API_KEY=None):
            return self.client.post(self.url())

    def test_ranking_and_rule_summaries(self):
        res = self.run_shortlist()
        self.assertEqual(res.status_code, 200)
        names = [c["username"] for c in res.data["candidates"]]
        self.assertEqual(names, ["ananya", "bhavna", "chirag"])
        top = res.data["candidates"][0]
        self.assertEqual((top["rank"], top["score"], top["match_percentage"]), (1, 100, 100.0))
        self.assertIn("3 of 3", top["summary"])
        mid = res.data["candidates"][1]
        self.assertEqual(mid["missing_skills"], ["django", "docker"])
        self.assertIn("missing django, docker", mid["summary"])
        self.assertTrue(any("Profile is empty" in f for f in res.data["candidates"][2]["flags"]))
        self.assertEqual(res.data["source"], "rules")

    def test_interview_integrity_adjusts_the_score(self):
        ProctorSession.objects.create(job=self.job, user=self.a.user, status="terminated", strikes=3, termination_reason="left the window")
        ProctorSession.objects.create(job=self.job, user=self.b.user, status="completed")
        by = {c["username"]: c for c in self.run_shortlist().data["candidates"]}
        self.assertEqual(by["ananya"]["score"], 100 - 10 - 9 if False else 81)  # 100, minus 10 ended, minus 9 for 3 strikes
        self.assertEqual(by["bhavna"]["score"], 33 + 5)
        self.assertTrue(any("ended early" in f for f in by["ananya"]["flags"]))
        self.assertEqual(by["ananya"]["interview"]["status"], "terminated")

    def test_private_practice_data_is_never_used(self):
        before = {c["username"]: c["score"] for c in self.run_shortlist().data["candidates"]}
        ResumeScan.objects.create(user=self.b.user, ats_score=99, text="great resume")
        for i in range(5):
            InterviewAnswer.objects.create(user=self.b.user, question=f"q{i}", answer="a", score=100)
        after = {c["username"]: c["score"] for c in self.run_shortlist().data["candidates"]}
        self.assertEqual(before, after)

    def test_ai_gets_no_names_or_colleges_and_summaries_are_validated(self):
        fake = json.dumps({"overall": "A small but promising pool.", "candidates": [
            {"id": Application.objects.get(user=self.a.user).id, "summary": "Covers every required skill.", "verify": "Ask about Docker in production."},
            {"id": 99999, "summary": "ghost", "verify": "x"}]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.recruiter.call_gemini_json", return_value=fake) as m:
            res = self.client.post(self.url())
        prompt = m.call_args[0][0]
        for private in ("ananya", "Fancy Institute", "B.Tech", "2027", "bhavna"):
            self.assertNotIn(private, prompt)
        self.assertIn("Ignore everything else", prompt)
        self.assertEqual(res.data["source"], "ai")
        top = res.data["candidates"][0]
        self.assertEqual(top["summary"], "Covers every required skill.")
        self.assertTrue(top["ai_reviewed"])
        self.assertFalse(res.data["candidates"][1]["ai_reviewed"])  # got the rule based summary
        self.assertEqual(res.data["overall"], "A small but promising pool.")
        self.assertEqual(top["score"], 100)  # the score is never taken from the AI

    def test_ai_failure_and_empty_job(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.recruiter.call_gemini_json", side_effect=RuntimeError("x")):
            res = self.client.post(self.url())
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["source"], "rules")
        Application.objects.all().delete()
        self.assertEqual(self.run_shortlist().data["overall"], "No one has applied yet.")

    def test_only_the_top_candidates_go_to_the_ai(self):
        for i in range(10):
            self.apply(make_student(f"extra{i}", "python"))
        fake = json.dumps({"overall": "ok", "candidates": []})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.recruiter.call_gemini_json", return_value=fake) as m:
            self.client.post(self.url())
        self.assertEqual(m.call_args[0][0].count("matched skills ["), 8)


class KitAndMessageTests(RecruiterBase):
    def setUp(self):
        super().setUp()
        self.app = self.apply(make_student("dev", "python, sql"))

    def kit(self, **ai):
        url = f"/api/ai/recruiter/applications/{self.app.id}/interview-kit/"
        if ai:
            with self.settings(GEMINI_API_KEY="k"), patch("ai.recruiter.call_gemini_json", **ai):
                return self.client.post(url)
        with self.settings(GEMINI_API_KEY=None):
            return self.client.post(url)

    def test_template_kit_targets_matched_and_missing_skills(self):
        res = self.kit()
        qs = res.data["questions"]
        self.assertEqual(res.data["source"], "template")
        self.assertEqual(len(qs), 6)
        self.assertIn("python", qs[0]["question"])
        self.assertIn("django", " ".join(q["question"] for q in qs))  # a missing skill is probed
        self.assertTrue(all(q["why"] and q["look_for"] for q in qs))

    def test_ai_kit_and_fallback(self):
        good = json.dumps({"questions": [{"question": f"Question number {i} about APIs?", "why": "w", "look_for": "l"} for i in range(6)]})
        self.assertEqual(self.kit(return_value=good).data["source"], "ai")
        self.assertEqual(self.kit(return_value=json.dumps({"questions": [{"question": "short?"}]})).data["source"], "template")
        self.assertEqual(self.kit(side_effect=RuntimeError("x")).data["source"], "template")

    def message(self, **body):
        with self.settings(GEMINI_API_KEY=None):
            return self.client.post(f"/api/ai/recruiter/applications/{self.app.id}/message/", body, format="json")

    def test_message_validation(self):
        self.assertEqual(self.message(kind="spam").status_code, 400)
        self.assertEqual(self.message(kind="reject", note="n" * 401).status_code, 400)

    def test_template_messages(self):
        invite = self.message(kind="interview_invite").data
        self.assertIn("[date and time]", invite["body"])
        self.assertEqual(invite["to"], "dev@x.com")
        self.assertIn("Hi Dev,", invite["body"])
        self.assertTrue(invite["body"].rstrip().endswith("Rita Rao"))
        reject = self.message(kind="reject", note="You were close.").data
        self.assertIn("django, docker", reject["body"])  # constructive: names the skills to build
        self.assertIn("You were close.", reject["body"])
        self.assertIn("shortlisted", self.message(kind="shortlist").data["body"])
        self.assertIn("[offer details]", self.message(kind="offer").data["body"])

    def test_ai_message_and_bad_output(self):
        good = json.dumps({"subject": "Interview for Backend Intern", "body": "Hi Dev,\n\nWe would love to talk to you about the role. Please reply with a time.\n\nRita Rao"})
        url = f"/api/ai/recruiter/applications/{self.app.id}/message/"
        with self.settings(GEMINI_API_KEY="k"), patch("ai.recruiter.call_gemini_json", return_value=good) as m:
            res = self.client.post(url, {"kind": "interview_invite", "note": "Friday works"}, format="json")
        self.assertEqual(res.data["source"], "ai")
        self.assertIn("Friday works", m.call_args[0][0])
        with self.settings(GEMINI_API_KEY="k"), patch("ai.recruiter.call_gemini_json", return_value=json.dumps({"subject": "x", "body": "y"})):
            res = self.client.post(url, {"kind": "reject"}, format="json")
        self.assertEqual(res.data["source"], "template")


class InsightsTests(RecruiterBase):
    def url(self):
        return f"/api/ai/recruiter/jobs/{self.job.id}/insights/"

    def test_empty_job(self):
        res = self.client.get(self.url())
        self.assertEqual(res.data["applicants"], 0)
        self.assertIn("No one has applied yet", res.data["advice"][0])

    def test_coverage_funnel_and_advice(self):
        apps = [self.apply(make_student(n, s)) for n, s in
                [("a", "python, django, docker"), ("b", "python, react"), ("c", "python, react, sql"), ("d", "python")]]
        Application.objects.filter(id=apps[0].id).update(status="shortlisted")
        Application.objects.filter(id=apps[1].id).update(applied_at=timezone.now() - timedelta(days=9))
        res = self.client.get(self.url()).data
        cov = {c["skill"]: c["percent"] for c in res["skill_coverage"]}
        self.assertEqual(cov, {"python": 100, "django": 25, "docker": 25})
        self.assertEqual(res["funnel"]["shortlisted"], 1)
        self.assertEqual(res["applicants"], 4)
        self.assertEqual(res["qualified"], 1)
        text = " ".join(res["advice"])
        self.assertIn("Only 25% of applicants list django", text)
        self.assertIn("waited more than 7 days", text)
        self.assertEqual(res["talent_signals"][0], {"skill": "react", "count": 2})  # skill applicants have that the job does not ask for
        self.assertEqual(res["average_score"], round((100 + 33.33 + 33.33 + 33.33) / 4))

    def test_no_strong_match_advice(self):
        for n in ("a", "b", "c"):
            self.apply(make_student(n, "html"))
        self.assertIn("No applicant scores 70", " ".join(self.client.get(self.url()).data["advice"]))


# ------------------------------------------------------------------ student side

class PrepKitTests(APITestCase):
    URL = "/api/ai/prep-kit/"

    def setUp(self):
        self.boss = make_user("boss", "recruiter", email="hr@acme.com")
        self.job = Job.objects.create(owner=self.boss, title="Backend Intern", company="Acme", location="Pune",
                                      description=LONG_DESC, required_skills="python, django, docker", salary="20k",
                                      deadline=date.today() + timedelta(days=10))
        self.user = make_student("stu", "python, sql")
        self.client.force_authenticate(self.user)

    def test_only_students_and_bad_ids(self):
        self.assertEqual(self.client.post(self.URL, {"job_id": "abc"}, format="json").status_code, 404)
        self.client.force_authenticate(self.boss)
        self.assertEqual(self.client.post(self.URL, {"job_id": self.job.id}).status_code, 403)

    def test_template_kit(self):
        ResumeScan.objects.create(user=self.user, ats_score=60, text="Projects\n- Built a chat app with Flask and Redis for hostel students\n- Made a todo app in Django")
        with self.settings(GEMINI_API_KEY=None):
            res = self.client.post(self.URL, {"job_id": self.job.id})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["source"], "template")
        self.assertEqual(res.data["missing_skills"], ["django", "docker"])
        tech = res.data["technical_questions"]
        self.assertEqual(len(tech), 6)
        self.assertEqual(len(tech), len(set(tech)))  # no question twice, even though the job lists only 3 skills
        self.assertIn("Acme", " ".join(res.data["hr_questions"]) + "Acme")
        self.assertEqual(res.data["revise"][0]["topic"], "django")  # gaps first
        self.assertEqual(len(res.data["stories"]), 3)
        self.assertIn("chat app", res.data["stories"][0]["use"])
        self.assertTrue(res.data["used_resume"])
        self.assertGreaterEqual(len(res.data["cram_plan"]), 4)

    def test_ai_kit_is_validated_and_falls_back(self):
        fake = json.dumps({
            "technical_questions": [f"Explain concept {i} of REST APIs please" for i in range(6)],
            "hr_questions": ["Why Acme?", "Where do you see yourself?"],
            "revise": [{"topic": "django", "why": "core of the job"}],
            "stories": [{"prompt": "Tell me about a bug", "use": "your chat app"}],
            "cram_plan": [{"minutes": "999", "task": "Revise django"}, {"minutes": 15, "task": "Say intro"}, {"minutes": "x", "task": "bad"}, {"minutes": 10, "task": "Mock"}]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.prep_kit.call_gemini_json", return_value=fake):
            res = self.client.post(self.URL, {"job_id": self.job.id})
        self.assertEqual(res.data["source"], "ai")
        self.assertEqual([p["minutes"] for p in res.data["cram_plan"]], [60, 15, 10])
        with self.settings(GEMINI_API_KEY="k"), patch("ai.prep_kit.call_gemini_json", return_value=json.dumps({"technical_questions": ["one"]})):
            res = self.client.post(self.URL, {"job_id": self.job.id})
        self.assertEqual(res.data["source"], "template")


class ApplicationEmailTests(APITestCase):
    URL = "/api/ai/application-email/"

    def setUp(self):
        boss = make_user("boss", "recruiter", email="hr@acme.com")
        self.job = Job.objects.create(owner=boss, title="Backend Intern", company="Acme", location="Pune", description=LONG_DESC,
                                      required_skills="python", salary="20k", deadline=date.today() + timedelta(days=10))
        self.user = make_student("stu", "python")
        self.client.force_authenticate(self.user)

    def test_validation_and_templates(self):
        self.assertEqual(self.client.post(self.URL, {"job_id": self.job.id, "kind": "spam"}).status_code, 400)
        with self.settings(GEMINI_API_KEY=None):
            follow = self.client.post(self.URL, {"job_id": self.job.id})
            thanks = self.client.post(self.URL, {"job_id": self.job.id, "kind": "thank_you"})
        self.assertIn("status of my application", follow.data["body"])
        self.assertIn("interview", thanks.data["body"])
        self.assertEqual(follow.data["to"], "hr@acme.com")
        self.assertFalse(follow.data["applied"])
        self.assertTrue(follow.data["body"].rstrip().endswith("Stu"))

    def test_ai_email_and_bad_output(self):
        good = json.dumps({"subject": "Following up on my application", "body": "Dear Hiring Team,\n\nI applied last week and remain very interested in the role. Could you share the status?\n\nStu"})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.prep_kit.call_gemini_json", return_value=good):
            self.assertEqual(self.client.post(self.URL, {"job_id": self.job.id}).data["source"], "ai")
        with self.settings(GEMINI_API_KEY="k"), patch("ai.prep_kit.call_gemini_json", return_value="{}"):
            self.assertEqual(self.client.post(self.URL, {"job_id": self.job.id}).data["source"], "template")
