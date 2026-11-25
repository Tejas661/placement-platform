from rest_framework.permissions import BasePermission
from accounts.models import UserRole


class IsRecruiter(BasePermission):

    def has_permission(self, request, view):

        if not request.user or not request.user.is_authenticated:
            return False

        try:
            user_role = UserRole.objects.get(user=request.user)

            return user_role.role == "recruiter"

        except UserRole.DoesNotExist:
            return False