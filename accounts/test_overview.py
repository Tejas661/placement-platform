from datetime import timedelta

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import StudentProfile, UserRole
from ai.models import InterviewAnswer, ResumeScan
from jobs.models import Application, Job


class OverviewTests(APITestCase):
    def setUp(self):
        mk = lambda n, r: (lambda u: (UserRole.objects.create(user=u, role=r), u)[1])(
            User.objects.create_user(n, password="Str0ng-pass-123")
        )
        self.student, self.recruiter = mk("stu", "student"), mk("rec", "recruiter")
        self.job = Job.objects.create(
            owner=self.recruiter, title="Dev", company="Acme", location="Pune", description="d",
            required_skills="python, django, sql", salary="5",
            deadline=timezone.localdate() + timedelta(days=5),
        )

    def test_students_only(self):
        self.assertEqual(self.client.get("/api/accounts/overview/").status_code, 401)
        self.client.force_authenticate(self.recruiter)
        self.assertEqual(self.client.get("/api/accounts/overview/").status_code, 403)

    def test_new_student_has_empty_but_valid_overview(self):
        self.client.force_authenticate(self.student)
        d = self.client.get("/api/accounts/overview/").data
        self.assertFalse(d["profile"]["exists"])
        self.assertEqual(d["stats"]["applied"], 0)
        self.assertIsNone(d["stats"]["avg_interview_score"])
        self.assertEqual(d["profile"]["completeness"], 0)
        self.assertEqual(d["readiness"]["score"], 0)
        self.assertEqual(d["readiness"]["level"], "Getting started")

    def test_overview_tracks_applications_scores_and_gaps(self):
        StudentProfile.objects.create(user=self.student, college="ABC", course="BTech",
                                      skills="python", graduation_year=2026)
        app = Application.objects.create(user=self.student, job=self.job, status="shortlisted")
        ResumeScan.objects.create(user=self.student, ats_score=55, skills=["python"])
        ResumeScan.objects.create(user=self.student, ats_score=72, skills=["python"])
        for sc in (60, 80):
            InterviewAnswer.objects.create(user=self.student, question="q", answer="a", score=sc)

        self.client.force_authenticate(self.student)
        d = self.client.get("/api/accounts/overview/").data

        self.assertEqual(d["stats"]["applied"], 1)
        self.assertEqual(d["stats"]["shortlisted"], 1)
        self.assertEqual(d["stats"]["avg_interview_score"], 70)
        self.assertEqual(d["stats"]["latest_ats_score"], 72)
        self.assertEqual([r["score"] for r in d["resume_scores"]], [55, 72])  # oldest first
        self.assertEqual(d["applications"][0]["status"], "shortlisted")
        self.assertEqual(d["applications"][0]["missing_skills"], ["django", "sql"])
        self.assertEqual({g["skill"] for g in d["skill_gaps"]}, {"django", "sql"})
        self.assertEqual(d["profile"]["completeness"], 100)

        r = d["readiness"]  # resume 72, technical 33, interview 70, profile 100, applications 20
        self.assertEqual({p["key"]: p["score"] for p in r["parts"]},
                         {"resume": 72, "technical": 33, "interview": 70, "profile": 100, "activity": 20})
        self.assertEqual(r["score"], 61)
        self.assertEqual(r["level"], "Almost ready")
        self.assertIn("Apply", r["next_step"])  # the weakest part is applications

    def test_one_student_never_sees_anothers_data(self):
        other = User.objects.create_user("other", password="Str0ng-pass-123")
        UserRole.objects.create(user=other, role="student")
        Application.objects.create(user=other, job=self.job)
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get("/api/accounts/overview/").data["stats"]["applied"], 0)
