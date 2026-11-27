from datetime import timedelta

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import StudentProfile, UserRole
from .models import Application, Job


def make_user(name, role, password="Str0ng-pass-123"):
    user = User.objects.create_user(username=name, password=password)
    UserRole.objects.create(user=user, role=role)
    return user


def job_payload(**overrides):
    data = {
        "title": "Backend Developer",
        "company": "Acme",
        "location": "Pune",
        "description": "Build APIs",
        "required_skills": "python, django, sql",
        "salary": "6 LPA",
        "deadline": str(timezone.localdate() + timedelta(days=10)),
    }
    data.update(overrides)
    return data


class JobPermissionTests(APITestCase):
    def setUp(self):
        self.recruiter = make_user("rec1", "recruiter")
        self.other_recruiter = make_user("rec2", "recruiter")
        self.student = make_user("stu1", "student")
        self.job = Job.objects.create(owner=self.recruiter, **{
            k: v for k, v in job_payload().items() if k != "deadline"
        }, deadline=timezone.localdate() + timedelta(days=10))

    def test_student_cannot_create_job(self):
        self.client.force_authenticate(self.student)
        res = self.client.post("/api/jobs/create/", job_payload(), format="json")
        self.assertEqual(res.status_code, 403)

    def test_recruiter_creates_job_and_becomes_owner(self):
        self.client.force_authenticate(self.recruiter)
        res = self.client.post("/api/jobs/create/", job_payload(), format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Job.objects.get(id=res.data["job_id"]).owner, self.recruiter)

    def test_past_deadline_rejected(self):
        self.client.force_authenticate(self.recruiter)
        past = str(timezone.localdate() - timedelta(days=1))
        res = self.client.post("/api/jobs/create/", job_payload(deadline=past), format="json")
        self.assertEqual(res.status_code, 400)

    def test_other_recruiter_cannot_edit_or_delete(self):
        self.client.force_authenticate(self.other_recruiter)
        self.assertEqual(
            self.client.put(f"/api/jobs/update/{self.job.id}/", {"title": "x"}, format="json").status_code, 404
        )
        self.assertEqual(self.client.delete(f"/api/jobs/delete/{self.job.id}/").status_code, 404)
        self.assertEqual(self.client.get(f"/api/jobs/applicants/{self.job.id}/").status_code, 404)
        self.assertTrue(Job.objects.filter(id=self.job.id).exists())

    def test_owner_can_edit_and_delete(self):
        self.client.force_authenticate(self.recruiter)
        res = self.client.put(f"/api/jobs/update/{self.job.id}/", {"title": "Lead"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.job.refresh_from_db()
        self.assertEqual(self.job.title, "Lead")
        self.assertEqual(self.client.delete(f"/api/jobs/delete/{self.job.id}/").status_code, 200)

    def test_job_list_is_public_and_hides_expired(self):
        Job.objects.create(
            owner=self.recruiter, title="Old", company="X", location="Y",
            description="d", required_skills="a", salary="1",
            deadline=timezone.localdate() - timedelta(days=2),
        )
        res = self.client.get("/api/jobs/")
        self.assertEqual(res.status_code, 200)
        titles = [j["title"] for j in res.data]
        self.assertIn("Backend Developer", titles)
        self.assertNotIn("Old", titles)

    def test_search_filter(self):
        res = self.client.get("/api/jobs/?q=django")
        self.assertEqual(len(res.data), 1)
        res = self.client.get("/api/jobs/?q=nothingmatches")
        self.assertEqual(len(res.data), 0)


class ApplicationFlowTests(APITestCase):
    def setUp(self):
        self.recruiter = make_user("rec1", "recruiter")
        self.other_recruiter = make_user("rec2", "recruiter")
        self.student = make_user("stu1", "student")
        StudentProfile.objects.create(
            user=self.student, college="ABC", course="BTech",
            skills="Python, SQL", graduation_year=2026,
        )
        self.job = Job.objects.create(
            owner=self.recruiter, title="Dev", company="Acme", location="Pune",
            description="d", required_skills="python, django, sql", salary="5",
            deadline=timezone.localdate() + timedelta(days=5),
        )

    def test_apply_once_only(self):
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.post(f"/api/jobs/apply/{self.job.id}/").status_code, 201)
        self.assertEqual(self.client.post(f"/api/jobs/apply/{self.job.id}/").status_code, 400)

    def test_recruiter_cannot_apply(self):
        self.client.force_authenticate(self.recruiter)
        self.assertEqual(self.client.post(f"/api/jobs/apply/{self.job.id}/").status_code, 403)

    def test_cannot_apply_after_deadline(self):
        self.job.deadline = timezone.localdate() - timedelta(days=1)
        self.job.save()
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.post(f"/api/jobs/apply/{self.job.id}/").status_code, 400)

    def test_unknown_job_is_404_not_500(self):
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.post("/api/jobs/apply/9999/").status_code, 404)

    def test_recruiter_sees_applicants_with_match_and_updates_status(self):
        app = Application.objects.create(user=self.student, job=self.job)

        self.client.force_authenticate(self.recruiter)
        res = self.client.get(f"/api/jobs/applicants/{self.job.id}/")
        self.assertEqual(res.status_code, 200)
        row = res.data[0]
        self.assertEqual(row["username"], "stu1")
        self.assertEqual(row["matched_skills"], ["python", "sql"])
        self.assertEqual(row["missing_skills"], ["django"])
        self.assertAlmostEqual(row["match_percentage"], 66.67, places=1)

        res = self.client.patch(
            f"/api/jobs/applications/{app.id}/status/", {"status": "shortlisted"}, format="json"
        )
        self.assertEqual(res.status_code, 200)
        app.refresh_from_db()
        self.assertEqual(app.status, "shortlisted")

    def test_other_recruiter_cannot_change_status(self):
        app = Application.objects.create(user=self.student, job=self.job)
        self.client.force_authenticate(self.other_recruiter)
        res = self.client.patch(
            f"/api/jobs/applications/{app.id}/status/", {"status": "offered"}, format="json"
        )
        self.assertEqual(res.status_code, 404)

    def test_invalid_status_rejected(self):
        app = Application.objects.create(user=self.student, job=self.job)
        self.client.force_authenticate(self.recruiter)
        res = self.client.patch(
            f"/api/jobs/applications/{app.id}/status/", {"status": "hired!!"}, format="json"
        )
        self.assertEqual(res.status_code, 400)

    def test_student_stats_follow_status(self):
        app = Application.objects.create(user=self.student, job=self.job)
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get("/api/jobs/stats/").data["journey_stage"], 1)
        app.status = "offered"
        app.save()
        stats = self.client.get("/api/jobs/stats/").data
        self.assertEqual(stats["journey_stage"], 3)
        self.assertEqual(stats["offers"], 1)

    def test_recommended_requires_profile_and_ranks(self):
        res = self.client.get("/api/jobs/recommended/")
        self.assertEqual(res.status_code, 401)

        self.client.force_authenticate(self.student)
        res = self.client.get("/api/jobs/recommended/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data[0]["matched_skills"], ["python", "sql"])

        StudentProfile.objects.filter(user=self.student).delete()
        self.assertEqual(self.client.get("/api/jobs/recommended/").status_code, 404)

    def test_save_and_unsave_job(self):
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.post(f"/api/jobs/save/{self.job.id}/").status_code, 201)
        self.assertEqual(len(self.client.get("/api/jobs/saved/").data), 1)
        self.client.delete(f"/api/jobs/save/{self.job.id}/")
        self.assertEqual(len(self.client.get("/api/jobs/saved/").data), 0)

    def test_withdraw_only_while_pending(self):
        app = Application.objects.create(user=self.student, job=self.job)
        self.client.force_authenticate(self.student)
        app.status = "shortlisted"
        app.save()
        self.assertEqual(self.client.delete(f"/api/jobs/apply/{self.job.id}/").status_code, 400)
        app.status = "applied"
        app.save()
        self.assertEqual(self.client.delete(f"/api/jobs/apply/{self.job.id}/").status_code, 200)
