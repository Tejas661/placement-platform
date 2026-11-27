from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import StudentProfile, UserRole


class SignupSerializer(serializers.Serializer):
    username = serializers.CharField(min_length=3, max_length=150)
    password = serializers.CharField(write_only=True)
    role = serializers.ChoiceField(
        choices=["student", "recruiter"], default="student"
    )

    def validate_username(self, value):
        value = value.strip()
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("Username already exists")
        return value

    def validate(self, attrs):
        # runs Django's password validators (length, common passwords, ...)
        user = User(username=attrs.get("username"))
        try:
            validate_password(attrs["password"], user=user)
        except Exception as exc:  # DjangoValidationError
            messages = getattr(exc, "messages", [str(exc)])
            raise serializers.ValidationError({"password": messages})
        return attrs

    def create(self, validated_data):
        role = validated_data.pop("role")
        user = User.objects.create_user(**validated_data)
        UserRole.objects.create(user=user, role=role)
        return user


class StudentProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentProfile
        fields = ["college", "course", "skills", "graduation_year"]

    def validate_skills(self, value):
        # normalise "Python ,  react,," -> "python, react"
        parts = [s.strip() for s in value.split(",") if s.strip()]
        return ", ".join(parts)


class RoleTokenSerializer(TokenObtainPairSerializer):
    """Same as the default login, but also returns username and role so the
    frontend does not need a second request."""

    def validate(self, attrs):
        data = super().validate(attrs)
        role = UserRole.objects.filter(user=self.user).first()
        data["username"] = self.user.username
        data["role"] = role.role if role else None
        return data
