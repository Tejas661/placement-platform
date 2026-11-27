from django.utils import timezone
from rest_framework import serializers

from .models import Job


class JobSerializer(serializers.ModelSerializer):
    is_expired = serializers.BooleanField(read_only=True)

    class Meta:
        model = Job
        fields = [
            "id",
            "title",
            "company",
            "location",
            "description",
            "required_skills",
            "salary",
            "deadline",
            "job_type",
            "work_mode",
            "is_expired",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_required_skills(self, value):
        parts = [s.strip() for s in value.split(",") if s.strip()]
        if not parts:
            raise serializers.ValidationError("Add at least one skill")
        return ", ".join(parts)

    def validate_deadline(self, value):
        # only block past dates when creating; editing an old job is allowed
        if self.instance is None and value < timezone.localdate():
            raise serializers.ValidationError("Deadline cannot be in the past")
        return value
