from django.contrib.auth.models import User
from django.db import models
from django.utils import timezone


class Job(models.Model):
    JOB_TYPES = [
        ("full_time", "Full-time"),
        ("internship", "Internship"),
        ("contract", "Contract"),
    ]
    WORK_MODES = [
        ("onsite", "On-site"),
        ("hybrid", "Hybrid"),
        ("remote", "Remote"),
    ]

    # null=True so jobs created before this field existed keep working
    owner = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="posted_jobs",
        null=True,
        blank=True,
    )
    title = models.CharField(max_length=200)
    company = models.CharField(max_length=200)
    location = models.CharField(max_length=100)
    description = models.TextField()
    required_skills = models.TextField()
    salary = models.CharField(max_length=100)
    deadline = models.DateField()
    job_type = models.CharField(
        max_length=20, choices=JOB_TYPES, default="full_time"
    )
    work_mode = models.CharField(
        max_length=20, choices=WORK_MODES, default="onsite"
    )
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        ordering = ["deadline", "-id"]

    def __str__(self):
        return self.title

    @property
    def is_expired(self):
        return self.deadline < timezone.localdate()

    def skill_list(self):
        return [s.strip().lower() for s in self.required_skills.split(",") if s.strip()]


class Application(models.Model):
    STATUS_CHOICES = [
        ("applied", "Applied"),
        ("shortlisted", "Shortlisted"),
        ("rejected", "Rejected"),
        ("offered", "Offer received"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    job = models.ForeignKey(Job, on_delete=models.CASCADE)
    applied_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default="applied"
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("user", "job")

    def __str__(self):
        return f"{self.user.username} - {self.job.title}"


class SavedJob(models.Model):
    """Bookmark a job to come back to it later."""

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    job = models.ForeignKey(Job, on_delete=models.CASCADE)
    saved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "job")
        ordering = ["-saved_at"]

    def __str__(self):
        return f"{self.user.username} saved {self.job.title}"
