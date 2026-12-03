from django.contrib.auth.models import User
from django.db import models


class InterviewAnswer(models.Model):
    """One evaluated answer from the mock interview, kept so students can see
    their progress over time."""

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    question = models.TextField()
    answer = models.TextField()
    score = models.PositiveSmallIntegerField(null=True, blank=True)
    evaluation = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user.username}: {self.question[:40]} ({self.score})"


class ResumeScan(models.Model):
    """History of resume scores, so students can see if edits helped."""

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    ats_score = models.PositiveSmallIntegerField()
    skills = models.JSONField(default=list)
    job = models.ForeignKey(
        "jobs.Job", null=True, blank=True, on_delete=models.SET_NULL
    )
    match_percentage = models.FloatField(null=True, blank=True)
    text = models.TextField(blank=True, default="")  # the resume text, for Studio and interview questions
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class ProctorSession(models.Model):
    """One proctored interview a student takes for a job they applied to."""

    STATUS_CHOICES = [
        ("active", "In progress"),
        ("completed", "Completed"),
        ("terminated", "Terminated"),
        ("abandoned", "Abandoned"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    job = models.ForeignKey(
        "jobs.Job", on_delete=models.CASCADE, related_name="proctor_sessions"
    )
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default="active")
    strikes = models.PositiveSmallIntegerField(default=0)
    termination_reason = models.CharField(max_length=200, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]


class ProctorEvent(models.Model):
    session = models.ForeignKey(
        ProctorSession, on_delete=models.CASCADE, related_name="events"
    )
    event_type = models.CharField(max_length=30)
    detail = models.CharField(max_length=200, blank=True)
    counted = models.BooleanField(default=False)  # did it add a strike?
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
