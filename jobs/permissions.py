from rest_framework.permissions import BasePermission

from accounts.models import UserRole


def user_role(user):
    if not user or not user.is_authenticated:
        return None
    role = UserRole.objects.filter(user=user).first()
    return role.role if role else None


class IsRecruiter(BasePermission):
    message = "Only recruiters can do this."

    def has_permission(self, request, view):
        return user_role(request.user) == "recruiter"


class IsStudent(BasePermission):
    message = "Only students can do this."

    def has_permission(self, request, view):
        return user_role(request.user) == "student"
