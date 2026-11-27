from rest_framework import status
from rest_framework.decorators import (
    api_view,
    permission_classes,
    throttle_classes,
)
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import StudentProfile, UserRole
from .serializers import (
    RoleTokenSerializer,
    SignupSerializer,
    StudentProfileSerializer,
)


class AuthThrottle(ScopedRateThrottle):
    scope = "auth"


def first_error(errors):
    """Turn serializer errors into one readable string (the frontend shows
    data.error)."""
    for value in errors.values():
        if isinstance(value, (list, tuple)) and value:
            return str(value[0])
        return str(value)
    return "Invalid data"


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([AuthThrottle])
def signup(request):
    serializer = SignupSerializer(data=request.data)

    if not serializer.is_valid():
        return Response(
            {"error": first_error(serializer.errors), "details": serializer.errors},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = serializer.save()
    role = user.userrole.role

    return Response(
        {
            "message": "User created successfully",
            "username": user.username,
            "role": role,
        },
        status=status.HTTP_201_CREATED,
    )


class LoginView(TokenObtainPairView):
    """POST username + password -> access, refresh, username, role."""

    serializer_class = RoleTokenSerializer
    permission_classes = [AllowAny]
    throttle_classes = [AuthThrottle]


@api_view(["GET"])
def get_user_role(request):
    user_role = UserRole.objects.filter(user=request.user).first()

    if not user_role:
        return Response(
            {"error": "User role not found"}, status=status.HTTP_404_NOT_FOUND
        )

    return Response({"username": request.user.username, "role": user_role.role})


class ProfileView(APIView):
    """GET / POST / PUT the logged-in student's profile."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = StudentProfile.objects.filter(user=request.user).first()
        if not profile:
            return Response(
                {"error": "Profile not created yet", "exists": False},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response({**StudentProfileSerializer(profile).data, "exists": True})

    def _save(self, request, success_message):
        profile = StudentProfile.objects.filter(user=request.user).first()
        serializer = StudentProfileSerializer(profile, data=request.data)

        if not serializer.is_valid():
            return Response(
                {"error": first_error(serializer.errors), "details": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer.save(user=request.user)
        return Response({"message": success_message, **serializer.data})

    def post(self, request):
        return self._save(request, "Profile saved successfully")

    def put(self, request):
        return self._save(request, "Profile updated successfully")
