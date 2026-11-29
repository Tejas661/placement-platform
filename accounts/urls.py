from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .overview import student_overview
from .views import LoginView, ProfileView, get_user_role, signup

urlpatterns = [
    path("signup/", signup),
    path("token/", LoginView.as_view()),
    path("token/refresh/", TokenRefreshView.as_view()),
    path("role/", get_user_role),
    path("overview/", student_overview),
    # same profile endpoint, old URLs kept so the current frontend keeps working
    path("profile/", ProfileView.as_view()),
    path("profile/create/", ProfileView.as_view()),
    path("profile/update/", ProfileView.as_view()),
]
